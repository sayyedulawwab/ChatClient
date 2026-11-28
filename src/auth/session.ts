import { refresh } from '../api/auth';
import { getStatus } from '../api/errors';

let sessionExpiredHandler: (() => void) | null = null;

/** Registered by AuthProvider: called when the session can no longer be renewed. */
export const setSessionExpiredHandler = (handler: (() => void) | null) => {
  sessionExpiredHandler = handler;
};

/**
 * When the cookies were last set by login or refresh, if this page saw it. The access token cookie lives
 * 15 minutes (ChatService `Jwt:AccessTokenLifetimeMinutes`), and its expiry can't be read from JavaScript.
 */
let renewedAt: number | null = null;
const RENEW_AFTER_MS = 13 * 60_000;

export const markSessionRenewed = () => {
  renewedAt = Date.now();
};

/** Ends the session (clears the cache, goes to login) because it could not be renewed. */
export const expireSession = () => {
  renewedAt = null;
  sessionExpiredHandler?.();
};

let inFlight: Promise<boolean> | null = null;

const REFRESH_LOCK = 'chat-refresh-token';

/**
 * Tabs share the refresh cookie, and each refresh rotates it: if two tabs sent the same cookie at once, the
 * server would see the second as a reused token and revoke the whole session. The Web Lock makes tabs take
 * turns, so a waiting tab sends the cookie the other tab just received.
 */
const refreshAcrossTabs = (): Promise<void> =>
  typeof navigator !== 'undefined' && 'locks' in navigator
    ? navigator.locks.request(REFRESH_LOCK, () => refresh())
    : refresh();

/**
 * Renews both cookies from the refresh cookie. Single-flight: concurrent callers in this tab share one
 * request, and other tabs wait for it (see refreshAcrossTabs).
 * Resolves false when there is no valid session (401); rejects on network or server errors.
 */
export const refreshSession = (): Promise<boolean> => {
  inFlight ??= refreshAcrossTabs()
    .then(() => {
      markSessionRenewed();
      return true;
    })
    .catch((error: unknown) => {
      if (getStatus(error) === 401) return false;
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};

/**
 * Makes sure the access token cookie is fresh before the hub (re)connects: a WebSocket handshake with an
 * expired cookie fails with 401, and SignalR can't retry it through the REST 401 handling.
 */
export const ensureFreshSession = async (): Promise<void> => {
  if (renewedAt !== null && Date.now() - renewedAt < RENEW_AFTER_MS) return;
  if (!(await refreshSession())) expireSession();
};
