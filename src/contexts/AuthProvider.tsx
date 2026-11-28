import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { logout as apiLogout } from '../api/auth';
import { meQueryOptions } from '../api/queries';
import { clearAccessToken, setAccessToken } from '../auth/accessToken';
import { refreshAccessToken, setSessionExpiredHandler } from '../auth/session';
import { AuthContext, AuthContextValue, Session } from './auth';

// The access token was stored here by the first version of the client.
const LEGACY_TOKEN_KEY = 'token';

/** `loading`: restoring the session on start. `active`: an access token is held. `none`: signed out. */
type Phase = 'loading' | 'active' | 'none';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>('loading');
  const [signedOutByUser, setSignedOutByUser] = useState(false);

  const me = useQuery({ ...meQueryOptions, enabled: phase === 'active' });

  const endSession = useCallback(
    (byUser: boolean) => {
      clearAccessToken();
      setSignedOutByUser(byUser);
      setPhase('none');
      queryClient.clear();
    },
    [queryClient],
  );

  // While the user signs out, a request in flight can get a 401 and fail to refresh (the cookie was just
  // revoked); that expiry must not turn a deliberate sign-out into "session expired".
  const signingOut = useRef(false);

  const logout = useCallback(() => {
    if (!signingOut.current) endSession(false);
  }, [endSession]);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    try {
      await apiLogout();
    } catch (error) {
      // The cookie may outlive a failed call, but the local session still ends.
      console.warn('Logout request failed', error);
    }
    // Leaving the signed-in routes unmounts ChatProvider, which stops the hub connection.
    endSession(true);
    signingOut.current = false;
  }, [endSession]);

  const login = useCallback(
    async (accessToken: string) => {
      setAccessToken(accessToken);
      try {
        await queryClient.fetchQuery(meQueryOptions);
      } catch (error) {
        clearAccessToken();
        throw error;
      }
      setSignedOutByUser(false);
      setPhase('active');
    },
    [queryClient],
  );

  // On start: drop the old localStorage token, then try to restore the session from the refresh cookie.
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
      // Storage may be unavailable; there is nothing to clean up then.
    }
    let cancelled = false;
    refreshAccessToken()
      .then((token) => {
        if (!cancelled) setPhase(token ? 'active' : 'none');
      })
      .catch((error: unknown) => {
        console.error('Could not restore the session', error);
        if (!cancelled) setPhase('none');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(logout);
    return () => setSessionExpiredHandler(null);
  }, [logout]);

  // The access token is valid but the user can't be loaded (e.g. the server is down): sign in again.
  useEffect(() => {
    if (phase === 'active' && me.isError) {
      console.error('Could not load the current user', me.error);
      endSession(false);
    }
  }, [phase, me.isError, me.error, endSession]);

  const session = useMemo<Session | null>(
    () => (phase === 'active' && me.data ? { userId: me.data.id, username: me.data.name } : null),
    [phase, me.data],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      isLoading: phase === 'loading' || (phase === 'active' && me.isPending),
      signedOutByUser,
      login,
      logout,
      signOut,
    }),
    [session, phase, me.isPending, signedOutByUser, login, logout, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
