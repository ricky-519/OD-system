import { Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { getDashboardPathByRole } from '../utils/roles';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { state } = useAppContext();

  if (state.auth.isInitializing) {
    return <div style={{ padding: '1.25rem' }}>Checking access...</div>;
  }

  if (!state.auth.isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(state.auth.role)) {
    return <Navigate to={getDashboardPathByRole(state.auth.role)} replace />;
  }

  return children;
}
