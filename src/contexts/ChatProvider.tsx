import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDirectConversations } from '../api/conversations';
import { getRooms } from '../api/rooms';
import type { DirectConversation, Member, Message, RoomSummary } from '../api/types';
import { HUB_URL } from '../config';
import { useAuth, useSession } from './auth';
import { ActiveThread, ChatContext, ChatContextValue, ConnectionStatus, useHubEvent } from './chat';

const increment = (counts: Readonly<Record<number, number>>, key: number) => ({
  ...counts,
  [key]: (counts[key] ?? 0) + 1,
});

const clear = (counts: Readonly<Record<number, number>>, key: number) => {
  if (!counts[key]) return counts;
  const next = { ...counts };
  delete next[key];
  return next;
};

export const ChatProvider = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  const { logout } = useAuth();
  const [connection, setConnection] = useState<HubConnection | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [onlineUsers, setOnlineUsers] = useState<ReadonlySet<number>>(new Set());
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [directs, setDirects] = useState<DirectConversation[]>([]);
  const [unreadRooms, setUnreadRooms] = useState<Record<number, number>>({});
  const [unreadDirects, setUnreadDirects] = useState<Record<number, number>>({});
  const activeThreadRef = useRef<ActiveThread>(null);

  const refreshRooms = useCallback(async () => {
    try {
      setRooms(await getRooms());
    } catch (error) {
      console.error('Failed to load rooms', error);
    } finally {
      setRoomsLoaded(true);
    }
  }, []);

  const refreshDirects = useCallback(async () => {
    try {
      setDirects(await getDirectConversations());
    } catch (error) {
      console.error('Failed to load direct messages', error);
    }
  }, []);

  const refreshOnline = useCallback(async (hub: HubConnection) => {
    try {
      const ids = await hub.invoke<number[]>('GetOnlineUsers');
      setOnlineUsers(new Set(ids));
    } catch (error) {
      console.error('Failed to load online users', error);
    }
  }, []);

  useEffect(() => {
    void refreshRooms();
    void refreshDirects();
  }, [refreshRooms, refreshDirects]);

  // One hub connection per signed-in token.
  useEffect(() => {
    const token = session.token;
    const hub = new HubConnectionBuilder()
      .withUrl(HUB_URL, { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    let disposed = false;

    hub.onreconnecting(() => !disposed && setStatus('reconnecting'));
    hub.onreconnected(() => {
      if (disposed) return;
      setStatus('connected');
      // The server re-subscribes the connection to all member rooms on connect.
      void refreshOnline(hub);
      void refreshRooms();
      void refreshDirects();
    });
    hub.onclose(() => !disposed && setStatus('disconnected'));

    setConnection(hub);
    setStatus('connecting');

    hub
      .start()
      .then(() => {
        if (disposed) return;
        setStatus('connected');
        void refreshOnline(hub);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        setStatus('disconnected');
        if (error instanceof Error && error.message.includes('401')) {
          logout();
          return;
        }
        console.error('Could not connect to the chat hub', error);
      });

    return () => {
      disposed = true;
      setConnection(null);
      void hub.stop();
    };
  }, [session.token, logout, refreshOnline, refreshRooms, refreshDirects]);

  const retry = useCallback(() => {
    if (!connection || connection.state !== HubConnectionState.Disconnected) return;
    setStatus('connecting');
    connection
      .start()
      .then(() => {
        setStatus('connected');
        void refreshOnline(connection);
        void refreshRooms();
        void refreshDirects();
      })
      .catch((error: unknown) => {
        setStatus('disconnected');
        console.error('Reconnect failed', error);
      });
  }, [connection, refreshOnline, refreshRooms, refreshDirects]);

  const invoke = useCallback(
    async <T,>(method: string, ...args: unknown[]): Promise<T> => {
      if (!connection || connection.state !== HubConnectionState.Connected) {
        throw new Error('Not connected to the chat server. Try again in a moment.');
      }
      return connection.invoke<T>(method, ...args);
    },
    [connection],
  ) as ChatContextValue['invoke'];

  const setActiveThread = useCallback((thread: ActiveThread) => {
    activeThreadRef.current = thread;
    if (thread?.kind === 'room') setUnreadRooms((counts) => clear(counts, thread.id));
    if (thread?.kind === 'dm') setUnreadDirects((counts) => clear(counts, thread.id));
  }, []);

  useHubEvent(connection, 'UserOnline', (userId: number) => {
    setOnlineUsers((current) => new Set(current).add(userId));
  });

  useHubEvent(connection, 'UserOffline', (userId: number) => {
    setOnlineUsers((current) => {
      const next = new Set(current);
      next.delete(userId);
      return next;
    });
  });

  useHubEvent(connection, 'ReceiveMessage', (message: Message) => {
    if (message.roomId === null || message.senderId === session.userId) return;
    const active = activeThreadRef.current;
    if (active?.kind === 'room' && active.id === message.roomId) return;
    setUnreadRooms((counts) => increment(counts, message.roomId as number));
  });

  useHubEvent(connection, 'ReceiveDirectMessage', (message: Message, recipientId: number) => {
    const partnerId = message.senderId === session.userId ? recipientId : message.senderId;
    if (directs.some((d) => d.userId === partnerId)) {
      setDirects((current) => {
        const existing = current.find((d) => d.userId === partnerId);
        if (!existing) return current;
        const updated: DirectConversation = { ...existing, lastMessage: message, updatedOn: message.createdOn };
        return [updated, ...current.filter((d) => d.userId !== partnerId)];
      });
    } else {
      void refreshDirects();
    }

    if (message.senderId === session.userId) return;
    const active = activeThreadRef.current;
    if (active?.kind === 'dm' && active.id === partnerId) return;
    setUnreadDirects((counts) => increment(counts, partnerId));
  });

  useHubEvent(connection, 'UserJoinedRoom', (roomId: number, member: Member) => {
    if (member.userId === session.userId) {
      void refreshRooms();
      return;
    }
    setRooms((current) => current.map((r) => (r.id === roomId ? { ...r, memberCount: r.memberCount + 1 } : r)));
  });

  useHubEvent(connection, 'UserLeftRoom', (roomId: number, userId: number) => {
    if (userId === session.userId) {
      void refreshRooms();
      return;
    }
    setRooms((current) =>
      current.map((r) => (r.id === roomId ? { ...r, memberCount: Math.max(0, r.memberCount - 1) } : r)),
    );
  });

  const value = useMemo<ChatContextValue>(
    () => ({
      connection,
      status,
      retry,
      onlineUsers,
      rooms,
      roomsLoaded,
      refreshRooms,
      directs,
      refreshDirects,
      unreadRooms,
      unreadDirects,
      setActiveThread,
      invoke,
    }),
    [
      connection,
      status,
      retry,
      onlineUsers,
      rooms,
      roomsLoaded,
      refreshRooms,
      directs,
      refreshDirects,
      unreadRooms,
      unreadDirects,
      setActiveThread,
      invoke,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
