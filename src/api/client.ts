import createClient, { type Middleware } from 'openapi-fetch';
import { API_URL } from '../config';
import { getAccessToken } from '../auth/accessToken';
import { expireSession, refreshAccessToken } from '../auth/session';
import type { paths } from './schema';

const isAuthPath = (schemaPath: string) => schemaPath.startsWith('/api/v1/auth/');

/** Copies of in-flight requests, so a 401 can be retried once (a Request body can only be read once). */
const pending = new Map<string, { copy: Request; token: string | null }>();

const withToken = (request: Request, token: string) => {
  const headers = new Headers(request.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return new Request(request, { headers });
};

const authMiddleware: Middleware = {
  onRequest({ request, schemaPath, id }) {
    if (isAuthPath(schemaPath)) return request;
    const token = getAccessToken();
    pending.set(id, { copy: request.clone(), token });
    return token ? withToken(request, token) : request;
  },

  async onResponse({ response, schemaPath, id }) {
    const sent = pending.get(id);
    pending.delete(id);
    if (response.status !== 401 || !sent || isAuthPath(schemaPath)) return response;

    // If another request already renewed the token since this one was sent, just retry with it.
    const current = getAccessToken();
    const token = current && current !== sent.token ? current : await refreshAccessToken().catch(() => undefined);
    if (token === undefined) return response; // The refresh endpoint was unreachable: keep the session, surface the 401.
    if (token === null) {
      expireSession();
      return response;
    }
    return fetch(withToken(sent.copy, token));
  },

  onError({ id }) {
    pending.delete(id);
  },
};

/** Typed REST client for everything except the auth endpoints (see `./auth.ts`). */
export const api = createClient<paths>({ baseUrl: API_URL });
api.use(authMiddleware);
