import { useMemo, useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, User as UserIcon, Sun, Moon, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';

function useOutsideAlerter(ref, onOutsideClick) {
  useEffect(() => {
    function handleClickOutside(event) {
      if (ref.current && !ref.current.contains(event.target)) {
        onOutsideClick();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [ref, onOutsideClick]);
}

function ThemeToggleButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" className="btn icon-btn" onClick={toggleTheme} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
      {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
    </button>
  );
}

function formatNotificationTimestamp(value) {
  if (!value) {
    return 'N/A';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }

  const day = `${date.getDate()}`.padStart(2, '0');
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const year = date.getFullYear();
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${day}-${month}-${year}, ${time}`;
}

export default function TopNavbar({ title }) {
  const navigate = useNavigate();
  const { state, logout, markNotificationRead, removeNotification, clearNotifications } = useAppContext();
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationPanelRef = useRef(null);

  useOutsideAlerter(notificationPanelRef, () => setShowNotifications(false));

  const visibleNotifications = useMemo(() => {
    const currentRole = state.auth.role;
    return state.notifications.filter((item) => {
      if (!item.audience || item.audience === 'all') {
        return true;
      }

      return Array.isArray(item.audience) && currentRole ? item.audience.includes(currentRole) : false;
    });
  }, [state.notifications, state.auth.role]);

  const unreadCount = useMemo(
    () => visibleNotifications.filter((item) => !item.read).length,
    [visibleNotifications]
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="top-nav">
      <div>
        <h1>{title}</h1>
        <p>
          Welcome back, {state.auth.user?.name || 'User'}!
        </p>
      </div>

      <div className="top-nav-actions">
        <ThemeToggleButton />
        <div className="notification-wrapper" ref={notificationPanelRef}>
          <button
            type="button"
            className="btn icon-btn notify-btn"
            onClick={() => setShowNotifications((prev) => !prev)}
            aria-label="Toggle notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && <span className="notify-badge">{unreadCount}</span>}
          </button>

          <div className={`notify-panel ${showNotifications ? 'visible' : ''}`}>
            <div className="notify-panel-header">
              <h4>Notifications</h4>
              <button
                type="button"
                className="btn ghost-btn"
                onClick={() => clearNotifications()}
                disabled={visibleNotifications.length === 0}
              >
                Clear Notifications
              </button>
            </div>
            {visibleNotifications.length === 0 ? (
              <p className="empty-note">No new notifications</p>
            ) : (
              <ul>
                {visibleNotifications.slice(0, 7).map((item) => (
                  <li key={item.id}>
                    <div className={`notify-item ${item.read ? 'read' : ''}`}>
                      <button
                        type="button"
                        className="notify-item-main"
                        onClick={() => markNotificationRead(item.id)}
                      >
                        <p>{item.message}</p>
                        <small>{formatNotificationTimestamp(item.createdAt)}</small>
                      </button>
                      <button
                        type="button"
                        className="notify-remove"
                        onClick={() => removeNotification(item.id)}
                        aria-label="Remove notification"
                        title="Remove notification"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="profile-chip">
          <span className="profile-avatar">
            {state.auth.user?.name?.slice(0, 1).toUpperCase() || <UserIcon size={18} />}
          </span>
          <div className="profile-chip-text">
            <strong>{state.auth.user?.name || 'User'}</strong>
            <small>{state.auth.role === 'admin' ? 'Club Admin' : state.auth.role}</small>
          </div>
        </div>

        <button type="button" className="btn icon-btn" onClick={handleLogout} title="Logout">
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}

