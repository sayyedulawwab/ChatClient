import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { logout as apiLogout } from '../api/auth';
import { meQueryOptions } from '../api/queries';
import { markSessionRenewed, setSessionExpiredHandler } from '../auth/session';
import { AuthContext, AuthContextValue, Session } from './auth';

// The access token was stored here by the first version of the client.
const LEGACY_TOKEN_KEY = 'token';

/** `loading`: checking the auth cookies on start. `active`: signed in. `none`: signed out. */
type Phase = 'loading' | 'active' | 'none';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>('loading');
  const [signedOutByUser, setSignedOutByUser] = useState(false);

  const me = useQuery({ ...meQueryOptions, enabled: phase === 'active' });

  const endSession = useCallback(
    (byUser: boolean) => {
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

  // Called after the login request set the cookies; resolves once the current user is loaded.
  const login = useCallback(async () => {
    markSessionRenewed();
    await queryClient.fetchQuery(meQueryOptions);
    setSignedOutByUser(false);
    setPhase('active');
  }, [queryClient]);

  // On start: drop the old localStorage token, then ask who is signed in. The browser sends the cookies; an
  // expired access token gets one refresh and a retry from the API client, so no separate restore step is needed.
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
      // Storage may be unavailable; there is nothing to clean up then.
    }
    let cancelled = false;
    queryClient
      .fetchQuery(meQueryOptions)
      .then(() => {
        if (!cancelled) setPhase('active');
      })
      .catch(() => {
        if (!cancelled) setPhase('none');
      });
    return () => {
      cancelled = true;
    };
  }, [queryClient]);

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
