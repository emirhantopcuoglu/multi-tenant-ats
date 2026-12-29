import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth-context';
import { FullPageSpinner } from './FullPageSpinner';

/* Company areas. Anonymous users go to /login; candidates go to the marketplace. */
export function RequireAuth() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <FullPageSpinner />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.kind === 'candidate') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
