import { createContext, useContext } from 'react';

export interface Session {
  userId: string;
  username: string;
}

export interface AuthContextValue {
  session: Session | null;
  isAuthenticated: boolean;
  /** True while the app is restoring the session from the refresh cookie on start. */
  isLoading: boolean;
  /** True after the user clicked Log out, so the sign-in page doesn't send them back where they were. */
  signedOutByUser: boolean;
  /** Starts a session from a fresh access token; resolves once the current user is loaded. */
  login: (accessToken: string) => Promise<void>;
  /** Ends the session because it expired or the server rejected it. */
  logout: () => void;
  /** Ends the session because the user asked to: revokes the refresh token on the server first. */
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

/** The signed-in session; only call below a ProtectedRoute. */
export const useSession = (): Session => {
  const { session } = useAuth();
  if (!session) {
    throw new Error('useSession requires a signed-in user');
  }
  return session;
};
