import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { queryKeys } from '../api/queries';
import type { DirectConversation, Message } from '../api/types';
import { CSRF_HEADERS } from '../api/csrf';
import { ensureFreshSession } from '../auth/session';
import { HUB_URL } from '../config';
import { useAuth, useSession } from './auth';
import { ActiveThread, ChatContext, ChatContextValue, ConnectionStatus, useHubEvent } from './chat';

const increment = (counts: Readonly<Record<string, number>>, key: string) => ({
  ...counts,
  [key]: (counts[key] ?? 0) + 1,
});

const clear = (counts: Readonly<Record<string, number>>, key: string) => {
  if (!counts[key]) return counts;
  const next = { ...counts };
  delete next[key];
  return next;
};

export const ChatProvider = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<HubConnection | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [onlineUsers, setOnlineUsers] = useState<ReadonlySet<string>>(new Set());
  const [unreadRooms, setUnreadRooms] = useState<Record<string, number>>({});
  const [unreadDirects, setUnreadDirects] = useState<Record<string, number>>({});
  const activeThreadRef = useRef<ActiveThread>(null);

  const refreshOnline = useCallback(async (hub: HubConnection) => {
    try {
      const ids = await hub.invoke<string[]>('GetOnlineUsers');
      setOnlineUsers(new Set(ids));
    } catch (error) {
      console.error('Failed to load online users', error);
    }
  }, []);

  // After a reconnect, rooms, members, conversations and message history may have changed while the connection was down.
  const refreshAfterReconnect = useCallback(
    (hub: HubConnection) => {
      void refreshOnline(hub);
      void queryClient.invalidateQueries();
    },
    [queryClient, refreshOnline],
  );

  // One hub connection per signed-in user. The browser sends the auth cookie on negotiate and the WebSocket
  // handshake. SignalR calls accessTokenFactory before every (re)connect, so it is used only to renew the
  // cookie first; it returns no token, and SignalR then adds no header.
  useEffect(() => {
    const hub = new HubConnectionBuilder()
      .withUrl(HUB_URL, {
        withCredentials: true,
        headers: CSRF_HEADERS,
        accessTokenFactory: async () => {
          await ensureFreshSession();
          return '';
        },
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    let disposed = false;

    hub.onreconnecting(() => !disposed && setStatus('reconnecting'));
    hub.onreconnected(() => {
      if (disposed) return;
      setStatus('connected');
      // The server re-subscribes the connection to all member rooms on connect.
      refreshAfterReconnect(hub);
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
  }, [session.userId, logout, refreshOnline, refreshAfterReconnect]);

  const retry = useCallback(() => {
    if (!connection || connection.state !== HubConnectionState.Disconnected) return;
    setStatus('connecting');
    connection
      .start()
      .then(() => {
        setStatus('connected');
        refreshAfterReconnect(connection);
      })
      .catch((error: unknown) => {
        setStatus('disconnected');
        console.error('Reconnect failed', error);
      });
  }, [connection, refreshAfterReconnect]);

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

  useHubEvent(connection, 'UserOnline', (userId: string) => {
    setOnlineUsers((current) => new Set(current).add(userId));
  });

  useHubEvent(connection, 'UserOffline', (userId: string) => {
    setOnlineUsers((current) => {
      const next = new Set(current);
      next.delete(userId);
      return next;
    });
  });

  useHubEvent(connection, 'ReceiveMessage', (message: Message) => {
    if (message.roomId == null || message.senderId === session.userId) return;
    const roomId = message.roomId;
    const active = activeThreadRef.current;
    if (active?.kind === 'room' && active.id === roomId) return;
    setUnreadRooms((counts) => increment(counts, roomId));
  });

  useHubEvent(connection, 'ReceiveDirectMessage', (message: Message, recipientId: string) => {
    const partnerId = message.senderId === session.userId ? recipientId : message.senderId;
    const known = queryClient.getQueryData<DirectConversation[]>(queryKeys.directs)?.some((d) => d.userId === partnerId);
    if (known) {
      queryClient.setQueryData<DirectConversation[]>(queryKeys.directs, (current) => {
        const existing = current?.find((d) => d.userId === partnerId);
        if (!current || !existing) return current;
        const updated: DirectConversation = { ...existing, lastMessage: message, updatedOnUtc: message.createdOnUtc };
        return [updated, ...current.filter((d) => d.userId !== partnerId)];
      });
    } else {
      void queryClient.invalidateQueries({ queryKey: queryKeys.directs });
    }

    if (message.senderId === session.userId) return;
    const active = activeThreadRef.current;
    if (active?.kind === 'dm' && active.id === partnerId) return;
    setUnreadDirects((counts) => increment(counts, partnerId));
  });

  // Membership changes refresh the room list (member counts) and every cached room's member list.
  useHubEvent(connection, 'UserJoinedRoom', () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.rooms });
  });

  useHubEvent(connection, 'UserLeftRoom', (roomId: string, userId: string) => {
    // Cached details of a room the user just left still say they are a member.
    if (userId === session.userId) queryClient.removeQueries({ queryKey: queryKeys.room(roomId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.rooms });
  });

  const value = useMemo<ChatContextValue>(
    () => ({ connection, status, retry, onlineUsers, unreadRooms, unreadDirects, setActiveThread, invoke }),
    [connection, status, retry, onlineUsers, unreadRooms, unreadDirects, setActiveThread, invoke],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
