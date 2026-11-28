import type { HubConnection } from '@microsoft/signalr';
import { createContext, useContext, useEffect, useRef } from 'react';
import type { Member, Message } from '../api/types';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type ActiveThread = { kind: 'room'; id: string } | { kind: 'dm'; id: string } | null;

/** Rooms, conversations and other server data come from TanStack Query (`src/api/queries.ts`); this holds the live connection state. */
export interface ChatContextValue {
  connection: HubConnection | null;
  status: ConnectionStatus;
  retry: () => void;
  onlineUsers: ReadonlySet<string>;
  unreadRooms: Readonly<Record<string, number>>;
  unreadDirects: Readonly<Record<string, number>>;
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

/** Server-to-client hub events and their arguments (see the contract). Ids are GUID strings. */
export interface HubEvents {
  ReceiveMessage: [message: Message];
  ReceiveDirectMessage: [message: Message, recipientId: string];
  UserTyping: [roomId: string, userId: string, username: string];
  UserTypingDirect: [userId: string, username: string];
  UserJoinedRoom: [roomId: string, member: Member];
  UserLeftRoom: [roomId: string, userId: string];
  UserOnline: [userId: string];
  UserOffline: [userId: string];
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
