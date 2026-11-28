import apiClient from './apiClient';
import type { DirectConversation, MessagePage } from './types';

export const getDirectConversations = async (): Promise<DirectConversation[]> => {
  const response = await apiClient.get<DirectConversation[]>('/conversations/direct');
  return response.data;
};

export const getDirectMessages = async (userId: number, page: number, pageSize: number): Promise<MessagePage> => {
  const response = await apiClient.get<MessagePage>(`/conversations/direct/${userId}/messages`, {
    params: { page, pageSize },
  });
  return response.data;
};
