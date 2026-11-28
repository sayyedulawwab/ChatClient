import createClient from 'openapi-fetch';
import { API_URL } from '../config';
import type { paths } from './schema';
import { unwrap } from './unwrap';

/**
 * Client for the auth endpoints. It has no middleware: no bearer header, no 401 retry, so a failed
 * login or refresh can never trigger another refresh. `credentials: 'include'` lets the browser store
 * and send the httpOnly refresh cookie; JavaScript never sees it.
 */
const authClient = createClient<paths>({ baseUrl: API_URL });

export const login = async (email: string, password: string): Promise<string> => {
  const result = await authClient.POST('/api/v1/auth/login', {
    body: { email, password },
    credentials: 'include',
  });
  return unwrap(result).accessToken;
};

export const register = async (name: string, email: string, password: string): Promise<void> => {
  unwrap(await authClient.POST('/api/v1/auth/register', { body: { name, email, password } }));
};

/** Exchanges the refresh cookie for a new access token (and a rotated cookie). Throws ApiError (401 if no valid cookie). */
export const refresh = async (): Promise<string> => {
  const result = await authClient.POST('/api/v1/auth/refresh', { credentials: 'include' });
  return unwrap(result).accessToken;
};

export const logout = async (): Promise<void> => {
  unwrap(await authClient.POST('/api/v1/auth/logout', { credentials: 'include' }));
};
