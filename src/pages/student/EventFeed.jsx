import { useMemo, useState } from 'react';
import { Search, Calendar, User } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';

const formatDateForDisplay = (rawDate) => {
  const cleanDate = `${rawDate || ''}`.trim();
  const parts = cleanDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) {
    return cleanDate || 'N/A';
  }

  const [, year, month, day] = parts;
  return `${day}-${month}-${year}`;
};

export default function EventFeed() {
  const { state, registerForEvent } = useAppContext();
  const [searchText, setSearchText] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [submittingEventId, setSubmittingEventId] = useState('');
  const canRegister = state.auth.role === 'student';

  const myRegistrations = useMemo(
    () => state.registrations.filter((r) => r.studentId === state.auth.user?.id),
    [state.registrations, state.auth.user?.id]
  );

  const handleRegister = async (eventId) => {
    setActionMessage('');
    setActionError('');
    setSubmittingEventId(eventId);

    const result = await registerForEvent(eventId);
    setSubmittingEventId('');

    if (!result?.success) {
      setActionError(result?.message || 'Unable to register right now.');
      return;
    }

    setActionMessage(result?.message || 'Registered successfully.');
  };

  const filteredEvents = useMemo(() => {
    const text = searchText.trim().toLowerCase();
    return state.events.filter((event) => {
      const matchesType = selectedType === 'All' || event.type === selectedType;
      const matchesText =
        !text ||
        event.title.toLowerCase().includes(text) ||
        event.description.toLowerCase().includes(text) ||
        event.organizer.toLowerCase().includes(text);
      return matchesType && matchesText && event.status === 'published';
    });
  }, [searchText, selectedType, state.events]);

  return (
    <div className="ui-card">
      <div className="ui-card-header">
        <div>
          <h3>Event Feed</h3>
          <p>{canRegister ? 'Explore and register for upcoming opportunities.' : 'Explore upcoming opportunities.'}</p>
        </div>
      </div>
      <div className="ui-card-content">
        <div className="feed-toolbar">
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '14px', color: 'var(--muted)' }} />
            <input
              type="text"
              placeholder="Search events..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ paddingLeft: '40px' }}
            />
          </div>
          <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)} aria-label="Filter by type">
            <option value="All">All Types</option>
            <option value="Internal">Internal</option>
            <option value="External">External</option>
            <option value="Club">Club</option>
          </select>
        </div>

        {actionMessage ? (
          <div className="badge ok" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {actionMessage}
          </div>
        ) : null}
        {actionError ? (
          <div className="badge" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {actionError}
          </div>
        ) : null}

        {filteredEvents.length === 0 ? (
          <div className="empty-note">
            <p>No events match your search or filter criteria.</p>
          </div>
        ) : (
          <div className="event-card-grid">
            {filteredEvents.map((event) => {
              const isRegistered = myRegistrations.some((r) => r.eventId === event.id);
              return (
                <article key={event.id} className="event-feed-card fade-in">
                  <header>
                    <h4>{event.title}</h4>
                    <span className={`badge ${event.type === 'Internal' ? 'ok' : 'warn'}`}>{event.type}</span>
                  </header>
                  <p>{event.description}</p>
                  <ul>
                    <li><Calendar size={14} /> {formatDateForDisplay(event.date)}</li>
                    <li><User size={14} /> {event.organizer}</li>
                  </ul>
                  <footer>
                    {canRegister ? (
                      <button
                        className="btn primary"
                        onClick={() => handleRegister(event.id)}
                        disabled={isRegistered || submittingEventId === event.id}
                      >
                        {isRegistered ? 'Registered' : submittingEventId === event.id ? 'Registering...' : 'Register'}
                      </button>
                    ) : (
                      <span className="badge muted">View only</span>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
