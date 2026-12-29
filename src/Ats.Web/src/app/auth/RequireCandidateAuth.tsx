import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth-context';
import { FullPageSpinner } from './FullPageSpinner';

/* Candidate areas. Anonymous users go to /candidate/login; company users go to /dashboard. */
export function RequireCandidateAuth() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <FullPageSpinner />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/candidate/login" replace state={{ from: location }} />;
  }

  if (user?.kind !== 'candidate') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
