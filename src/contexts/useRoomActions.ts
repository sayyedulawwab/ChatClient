import { useCallback } from 'react';
import { createRoom, joinByInvite, joinRoom, leaveRoom } from '../api/rooms';
import type { RoomSummary } from '../api/types';
import { useChat } from './chat';

/**
 * REST membership changes plus the sidebar refresh. The server adds or removes all of the user's
 * hub connections to the room's group itself, so no hub call is needed here.
 */
export const useRoomActions = () => {
  const { refreshRooms } = useChat();

  const afterJoin = useCallback(
    async (room: RoomSummary) => {
      await refreshRooms();
      return room;
    },
    [refreshRooms],
  );

  const create = useCallback(
    async (name: string, password: string | null) => afterJoin(await createRoom(name, password)),
    [afterJoin],
  );

  const join = useCallback(
    async (roomId: number, password?: string | null) => afterJoin(await joinRoom(roomId, password)),
    [afterJoin],
  );

  const joinInvite = useCallback(async (code: string) => afterJoin(await joinByInvite(code)), [afterJoin]);

  const leave = useCallback(
    async (roomId: number) => {
      await leaveRoom(roomId);
      await refreshRooms();
    },
    [refreshRooms],
  );

  return { create, join, joinInvite, leave };
};
