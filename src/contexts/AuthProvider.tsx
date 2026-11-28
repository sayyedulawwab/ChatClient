import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from '../api/apiClient';
import { decodeSession, Session, TOKEN_KEY } from '../auth/token';
import { AuthContext, AuthContextValue } from './auth';

const readStoredSession = (): Session | null => {
  const session = decodeSession(localStorage.getItem(TOKEN_KEY));
  if (!session) localStorage.removeItem(TOKEN_KEY);
  return session;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  // Decoded synchronously so the first render already knows the user.
  const [session, setSession] = useState<Session | null>(readStoredSession);

  const [signedOutByUser, setSignedOutByUser] = useState(false);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setSignedOutByUser(false);
    setSession(null);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setSignedOutByUser(true);
    setSession(null);
  }, []);

  const login = useCallback((token: string) => {
    const next = decodeSession(token);
    if (!next) {
      throw new Error('The server returned an invalid or expired token.');
    }
    localStorage.setItem(TOKEN_KEY, token);
    setSignedOutByUser(false);
    setSession(next);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Log out when the token expires (there is no refresh flow).
  useEffect(() => {
    if (!session?.expiresAt) return;
    const timeout = window.setTimeout(logout, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [session, logout]);

  // Keep tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY) setSession(decodeSession(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ session, isAuthenticated: session !== null, signedOutByUser, login, logout, signOut }),
    [session, signedOutByUser, login, logout, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
