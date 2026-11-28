import { jwtDecode } from 'jwt-decode';

export const TOKEN_KEY = 'token';

const NAME_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name';
const EMAIL_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress';
const ID_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';

interface DecodedToken {
  exp?: number;
  [NAME_CLAIM]?: string;
  [EMAIL_CLAIM]?: string;
  [ID_CLAIM]?: string;
}

export interface Session {
  token: string;
  userId: number;
  username: string;
  email: string;
  /** Expiry in ms since epoch, or null if the token has none. */
  expiresAt: number | null;
}

/** Decodes a token into a session; null if it is malformed, has no user id, or has expired. */
export const decodeSession = (token: string | null): Session | null => {
  if (!token) return null;
  try {
    const decoded = jwtDecode<DecodedToken>(token);
    const userId = Number(decoded[ID_CLAIM]);
    if (!Number.isFinite(userId)) return null;
    const expiresAt = decoded.exp ? decoded.exp * 1000 : null;
    if (expiresAt !== null && expiresAt <= Date.now()) return null;
    return {
      token,
      userId,
      username: decoded[NAME_CLAIM] ?? '',
      email: decoded[EMAIL_CLAIM] ?? '',
      expiresAt,
    };
  } catch {
    return null;
  }
};
