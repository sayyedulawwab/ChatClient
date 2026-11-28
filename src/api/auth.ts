import apiClient from './apiClient';
import type { AccessTokenResponse } from './types';

export const login = async (email: string, password: string): Promise<AccessTokenResponse> => {
  const response = await apiClient.post<AccessTokenResponse>('/users/login', { email, password });
  return response.data;
};

export const register = async (name: string, email: string, password: string): Promise<number> => {
  const response = await apiClient.post<number>('/users/register', { name, email, password });
  return response.data;
};
