export default function EventList({ events, registrations, onRegister, showRegisterButton }) {
  return (
    <section className="card">
      <h2>Events</h2>
      {events.length === 0 ? (
        <p>No events available.</p>
      ) : (
        <ul className="list">
          {events.map((event) => {
            const totalRegistrations = registrations.filter((item) => item.eventId === event.id).length;

            return (
              <li key={event.id} className="list-item">
                <div>
                  <strong>{event.title}</strong>
                  <p>Date: {event.date}</p>
                  <p>Created by: {event.createdBy}</p>
                  <p>Registrations: {totalRegistrations}</p>
                </div>
                {showRegisterButton ? (
                  <button type="button" onClick={() => onRegister(event.id)}>
                    Register
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
