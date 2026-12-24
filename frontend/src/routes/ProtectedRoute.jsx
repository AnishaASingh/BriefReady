import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { LoadingState } from '../components/ui/States';

/**
 * Real auth guard backed by FastAPI HttpOnly refresh cookie + in-memory JWT access token.
 */
export function ProtectedRoute() {
  const { authStatus } = useApp();
  const location = useLocation();

  if (authStatus === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)]">
        <LoadingState label="Restoring BriefReady session..." />
      </div>
    );
  }

  if (authStatus !== 'authenticated') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
