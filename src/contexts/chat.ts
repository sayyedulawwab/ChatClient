import type { HubConnection } from '@microsoft/signalr';
import { createContext, useContext, useEffect, useRef } from 'react';
import type { DirectConversation, Member, Message, RoomSummary } from '../api/types';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type ActiveThread = { kind: 'room'; id: number } | { kind: 'dm'; id: number } | null;

export interface ChatContextValue {
  connection: HubConnection | null;
  status: ConnectionStatus;
  retry: () => void;
  onlineUsers: ReadonlySet<number>;
  rooms: RoomSummary[];
  roomsLoaded: boolean;
  refreshRooms: () => Promise<void>;
  directs: DirectConversation[];
  refreshDirects: () => Promise<void>;
  unreadRooms: Readonly<Record<number, number>>;
  unreadDirects: Readonly<Record<number, number>>;
  setActiveThread: (thread: ActiveThread) => void;
  /** Invokes a hub method; rejects if the connection is not up. */
  invoke: <T = void>(method: string, ...args: unknown[]) => Promise<T>;
}

export const ChatContext = createContext<ChatContextValue | undefined>(undefined);

export const useChat = (): ChatContextValue => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};

/** Server-to-client hub events and their arguments (see the contract). */
export interface HubEvents {
  ReceiveMessage: [message: Message];
  ReceiveDirectMessage: [message: Message, recipientId: number];
  UserTyping: [roomId: number, userId: number, username: string];
  UserTypingDirect: [userId: number, username: string];
  UserJoinedRoom: [roomId: number, member: Member];
  UserLeftRoom: [roomId: number, userId: number];
  UserOnline: [userId: number];
  UserOffline: [userId: number];
}

/** Subscribes to a hub event for the lifetime of the component. The handler may change between renders. */
export const useHubEvent = <K extends keyof HubEvents>(
  connection: HubConnection | null,
  event: K,
  handler: (...args: HubEvents[K]) => void,
) => {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!connection) return;
    const listener = (...args: unknown[]) => handlerRef.current(...(args as HubEvents[K]));
    connection.on(event, listener);
    return () => connection.off(event, listener);
  }, [connection, event]);
};
