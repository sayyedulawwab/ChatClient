import apiClient from './apiClient';
import type { MessagePage, RoomDetails, RoomSummary } from './types';

const passwordOrNull = (password?: string | null) =>
  password && password.trim().length > 0 ? password : null;

export const getRooms = async (): Promise<RoomSummary[]> => {
  const response = await apiClient.get<RoomSummary[]>('/rooms');
  return response.data;
};

export const createRoom = async (name: string, password?: string | null): Promise<RoomSummary> => {
  const response = await apiClient.post<RoomSummary>('/rooms', { name, password: passwordOrNull(password) });
  return response.data;
};

export const getRoom = async (roomId: number): Promise<RoomDetails> => {
  const response = await apiClient.get<RoomDetails>(`/rooms/${roomId}`);
  return response.data;
};

export const joinRoom = async (roomId: number, password?: string | null): Promise<RoomSummary> => {
  const response = await apiClient.post<RoomSummary>(`/rooms/${roomId}/join`, { password: passwordOrNull(password) });
  return response.data;
};

export const getInvite = async (inviteCode: string): Promise<RoomSummary> => {
  const response = await apiClient.get<RoomSummary>(`/rooms/invites/${encodeURIComponent(inviteCode)}`);
  return response.data;
};

export const joinByInvite = async (inviteCode: string): Promise<RoomSummary> => {
  const response = await apiClient.post<RoomSummary>(`/rooms/invites/${encodeURIComponent(inviteCode)}/join`);
  return response.data;
};

export const leaveRoom = async (roomId: number): Promise<void> => {
  await apiClient.delete(`/rooms/${roomId}/membership`);
};

export const getRoomMessages = async (roomId: number, page: number, pageSize: number): Promise<MessagePage> => {
  const response = await apiClient.get<MessagePage>(`/rooms/${roomId}/messages`, { params: { page, pageSize } });
  return response.data;
};
