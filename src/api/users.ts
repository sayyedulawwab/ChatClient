import apiClient from './apiClient';
import type { UserSummary } from './types';

export const searchUsers = async (search: string): Promise<UserSummary[]> => {
  const response = await apiClient.get<UserSummary[]>('/users', {
    params: search.trim() ? { search: search.trim() } : undefined,
  });
  return response.data;
};
