// The access token lives in module memory only: never in localStorage or sessionStorage.
// A page reload loses it, and the app gets a new one from the httpOnly refresh cookie.

let accessToken: string | null = null;

export const getAccessToken = (): string | null => accessToken;

export const setAccessToken = (token: string) => {
  accessToken = token;
};

export const clearAccessToken = () => {
  accessToken = null;
};

/** Expiry of a JWT in ms since epoch, read from its payload; null if it has none or is malformed. */
export const tokenExpiresAt = (token: string): number | null => {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const claims: unknown = JSON.parse(atob(padded));
    const exp = (claims as { exp?: unknown } | null)?.exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
};

/** True if the token is missing, malformed, expired, or expires within `skewMs`. */
export const isExpiring = (token: string | null, skewMs: number): boolean => {
  if (!token) return true;
  const expiresAt = tokenExpiresAt(token);
  return expiresAt === null || expiresAt - Date.now() <= skewMs;
};
