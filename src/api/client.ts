import createClient, { type Middleware } from 'openapi-fetch';
import { API_URL } from '../config';
import { expireSession, refreshSession } from '../auth/session';
import { CSRF_HEADERS } from './csrf';
import type { paths } from './schema';

const isAuthPath = (schemaPath: string) => schemaPath.startsWith('/api/v1/auth/');

/** Copies of in-flight requests, so a 401 can be retried once (a Request body can only be read once). */
const pending = new Map<string, Request>();

/** On a 401 the access token cookie has expired: renew both cookies once and retry the request. */
const refreshOn401: Middleware = {
  onRequest({ request, schemaPath, id }) {
    if (!isAuthPath(schemaPath)) pending.set(id, request.clone());
    return request;
  },

  async onResponse({ response, schemaPath, id }) {
    const copy = pending.get(id);
    pending.delete(id);
    if (response.status !== 401 || !copy || isAuthPath(schemaPath)) return response;

    const renewed = await refreshSession().catch(() => undefined);
    if (renewed === undefined) return response; // The refresh endpoint was unreachable: keep the session, surface the 401.
    if (!renewed) {
      expireSession();
      return response;
    }
    return fetch(copy);
  },

  onError({ id }) {
    pending.delete(id);
  },
};

/**
 * Typed REST client for everything except the auth endpoints (see `./auth.ts`). The browser sends the
 * auth cookies (`credentials: 'include'`), and every request carries the CSRF header.
 */
export const api = createClient<paths>({ baseUrl: API_URL, credentials: 'include', headers: CSRF_HEADERS });
api.use(refreshOn401);
