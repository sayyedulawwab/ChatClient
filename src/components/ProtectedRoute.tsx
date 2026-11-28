import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/auth';

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, signedOutByUser } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    // A deliberate log-out starts fresh; an expired or rejected session comes back to the same page.
    if (signedOutByUser) return <Navigate to="/login" replace />;
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
