export default function NotificationPanel({ notifications, onMarkRead }) {
  return (
    <section className="card">
      <h2>Notifications</h2>
      {notifications.length === 0 ? (
        <p>No notifications.</p>
      ) : (
        <ul className="list">
          {notifications.map((notification) => (
            <li key={notification.id} className="list-item">
              <div>
                <p>{notification.message}</p>
                <small>{new Date(notification.createdAt).toLocaleString()}</small>
              </div>
              {!notification.read ? (
                <button type="button" onClick={() => onMarkRead(notification.id)}>
                  Mark Read
                </button>
              ) : (
                <span className="pill">Read</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
