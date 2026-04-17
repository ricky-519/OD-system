import { useState } from 'react';
import { useAppContext } from '../../context/AppContext';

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

export default function TeacherNotifications() {
  const { state, markNotificationRead, markAllNotificationsRead, removeNotification, clearNotifications } = useAppContext();
  const [error, setError] = useState('');
  const visibleNotifications = state.notifications.filter((item) => {
    if (!item.audience || item.audience === 'all') {
      return true;
    }

    return Array.isArray(item.audience) && state.auth.role
      ? item.audience.includes(state.auth.role)
      : false;
  });

  const handleMarkRead = async (notificationId) => {
    setError('');
    try {
      await markNotificationRead(notificationId);
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError('Mark Read is blocked by access rules for this account.');
        return;
      }
      setError('Unable to mark notification as read right now. Please try again.');
    }
  };

  const handleMarkAllRead = async () => {
    setError('');
    try {
      await markAllNotificationsRead();
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError('Mark All Read is blocked by access rules for this account.');
        return;
      }
      setError('Unable to mark all notifications as read right now. Please try again.');
    }
  };

  const handleRemoveNotification = async (notificationId) => {
    setError('');
    try {
      await removeNotification(notificationId);
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError('Remove notification is blocked by access rules for this account.');
        return;
      }
      setError('Unable to remove notification right now. Please try again.');
    }
  };

  const handleClearNotifications = async () => {
    setError('');
    try {
      await clearNotifications();
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError('Clear notifications is blocked by access rules for this account.');
        return;
      }
      setError('Unable to clear notifications right now. Please try again.');
    }
  };

  const unreadCount = visibleNotifications.filter((item) => !item.read).length;

  return (
    <div className="ui-card">
      <div className="ui-card-header">
        <h3>Notifications</h3>
        <div className="action-buttons">
          <button
            type="button"
            className="btn ghost-btn"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
          >
            Mark All Read
          </button>
          <button
            type="button"
            className="btn ghost-btn danger"
            onClick={handleClearNotifications}
            disabled={visibleNotifications.length === 0}
          >
            Clear Notifications
          </button>
        </div>
      </div>
      <div className="ui-card-content">
        {error ? (
          <div className="badge" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {error}
          </div>
        ) : null}
        {visibleNotifications.length === 0 ? (
          <div className="empty-note">
            <p>No new notifications.</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Message</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleNotifications.map((item) => (
                  <tr key={item.id}>
                    <td>{item.message}</td>
                    <td>{formatNotificationTimestamp(item.createdAt)}</td>
                    <td>
                      {item.read ? (
                        <span className="badge muted">Read</span>
                      ) : (
                        <button
                          type="button"
                          className="btn primary-btn"
                          style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                          onClick={() => handleMarkRead(item.id)}
                        >
                          Mark Read
                        </button>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn ghost-btn danger"
                        style={{ padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                        onClick={() => handleRemoveNotification(item.id)}
                        aria-label="Remove notification"
                        title="Remove notification"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
