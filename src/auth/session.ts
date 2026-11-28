import { refresh } from '../api/auth';
import { getStatus } from '../api/errors';
import { clearAccessToken, getAccessToken, isExpiring, setAccessToken } from './accessToken';

/** Refresh the token when it has less than this left. */
const EXPIRY_SKEW_MS = 60_000;

let sessionExpiredHandler: (() => void) | null = null;

/** Registered by AuthProvider: called when the session can no longer be renewed. */
export const setSessionExpiredHandler = (handler: (() => void) | null) => {
  sessionExpiredHandler = handler;
};

/** Ends the session (clears the token and cache, goes to login) because it could not be renewed. */
export const expireSession = () => {
  clearAccessToken();
  sessionExpiredHandler?.();
};

let inFlight: Promise<string | null> | null = null;

const REFRESH_LOCK = 'chat-refresh-token';

/**
 * Tabs share the refresh cookie, and each refresh rotates it: if two tabs sent the same cookie at once, the
 * server would see the second as a reused token and revoke the whole session. The Web Lock makes tabs take
 * turns, so a waiting tab sends the cookie the other tab just received.
 */
const refreshAcrossTabs = (): Promise<string> =>
  typeof navigator !== 'undefined' && 'locks' in navigator
    ? navigator.locks.request(REFRESH_LOCK, () => refresh())
    : refresh();

/**
 * Gets a new access token from the refresh cookie. Single-flight: concurrent callers in this tab share one
 * request, and other tabs wait for it (see refreshAcrossTabs).
 * Resolves null when there is no valid session (401); rejects on network or server errors.
 */
export const refreshAccessToken = (): Promise<string | null> => {
  inFlight ??= refreshAcrossTabs()
    .then((token) => {
      setAccessToken(token);
      return token;
    })
    .catch((error: unknown) => {
      if (getStatus(error) === 401) {
        clearAccessToken();
        return null;
      }
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};

/** A token that is valid now, refreshing first if it is missing, expired or about to expire. For SignalR's `accessTokenFactory`. */
export const getValidAccessToken = async (): Promise<string> => {
  const current = getAccessToken();
  if (current && !isExpiring(current, EXPIRY_SKEW_MS)) return current;
  const next = await refreshAccessToken();
  if (!next) {
    expireSession();
    return '';
  }
  return next;
};
