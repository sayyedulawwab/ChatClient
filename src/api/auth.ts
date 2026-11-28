import createClient from 'openapi-fetch';
import { API_URL } from '../config';
import { CSRF_HEADERS } from './csrf';
import type { paths } from './schema';
import { unwrap } from './unwrap';

/**
 * Client for the auth endpoints. It has no middleware, so a failed login or refresh can never trigger
 * another refresh. The tokens are httpOnly cookies the API sets and the browser sends
 * (`credentials: 'include'`); JavaScript never sees them.
 */
const authClient = createClient<paths>({ baseUrl: API_URL, credentials: 'include', headers: CSRF_HEADERS });

/** Sets both auth cookies. Throws ApiError (401 for wrong credentials). */
export const login = async (email: string, password: string): Promise<void> => {
  unwrap(await authClient.POST('/api/v1/auth/login', { body: { email, password } }));
};

export const register = async (name: string, email: string, password: string): Promise<void> => {
  unwrap(await authClient.POST('/api/v1/auth/register', { body: { name, email, password } }));
};

/** Rotates both cookies using the refresh cookie. Throws ApiError (401 if there is no valid session). */
export const refresh = async (): Promise<void> => {
  unwrap(await authClient.POST('/api/v1/auth/refresh'));
};

export const logout = async (): Promise<void> => {
  unwrap(await authClient.POST('/api/v1/auth/logout'));
};
