import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { getDashboardPathByRole } from '../utils/roles';

export default function Navbar() {
  const { state, logout } = useAppContext();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-brand">Smart OD & Event Management</div>
      <nav className="navbar-links">
        {!state.auth.isAuthenticated ? (
          <Link to="/login">Login</Link>
        ) : (
          <>
            <Link to={getDashboardPathByRole(state.auth.role)}>Dashboard</Link>
            <button type="button" onClick={handleLogout} className="logout-btn">
              Logout
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
