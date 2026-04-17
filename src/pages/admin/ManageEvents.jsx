import { useState, useMemo, useEffect } from 'react';
import { Edit, Trash2, PlusCircle, Search, Users } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import EventFormModal from './EventFormModal';

export default function ManageEvents() {
  const { state, addEvent, updateEvent, deleteEvent, cancelEvent } = useAppContext();
  const [isModalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingCreate, setPendingCreate] = useState(null);
  const [viewingEvent, setViewingEvent] = useState(null);

  const filteredEvents = useMemo(() => {
    const text = searchText.trim().toLowerCase();
    if (!text) return state.events;
    return state.events.filter(
      (event) =>
        event.title.toLowerCase().includes(text) ||
        event.organizer.toLowerCase().includes(text)
    );
  }, [searchText, state.events]);

  const canManageEvent = (event) => {
    const ownerId = `${event?.createdById || ''}`.trim();
    if (ownerId) {
      return ownerId === state.auth.user?.id;
    }

    const organizer = `${event?.organizer || ''}`.trim().toLowerCase();
    const userName = `${state.auth.user?.name || ''}`.trim().toLowerCase();
    return Boolean(organizer && userName && organizer === userName);
  };

  const eventRegistrations = useMemo(() => {
    if (!viewingEvent?.id) {
      return [];
    }

    return state.registrations
      .filter((registration) => registration.eventId === viewingEvent.id)
      .sort((a, b) => {
        const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bt - at;
      });
  }, [state.registrations, viewingEvent?.id]);

  const formatDateForDisplay = (rawDate) => {
    const cleanDate = `${rawDate || ''}`.trim();
    const parts = cleanDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!parts) {
      return cleanDate || 'N/A';
    }

    const [, year, month, day] = parts;
    return `${day}-${month}-${year}`;
  };

  const getEventTypeLabel = (type) => {
    const normalized = `${type || ''}`.trim().toLowerCase();
    if (normalized === 'external') {
      return 'External';
    }
    if (normalized === 'club') {
      return 'Club';
    }
    return 'Internal';
  };

  const handleSaveEvent = async (eventData) => {
    setError('');
    setIsSuccess(false);
    setSuccessMessage('');
    setIsSubmitting(true);
    const isEdit = !!eventData.id;
    if (!isEdit) {
      setPendingCreate({
        title: `${eventData.title || ''}`.trim(),
        date: `${eventData.date || ''}`.trim(),
        time: `${eventData.time || ''}`.trim(),
        location: `${eventData.location || ''}`.trim(),
        organizer: `${state.auth.user?.name || ''}`.trim(),
      });
    } else {
      setPendingCreate(null);
    }
    try {
      if (eventData.id) {
        await updateEvent(eventData.id, eventData);
      } else {
        await addEvent({
          ...eventData,
          organizer: state.auth.user?.name,
        });
      }
      setModalOpen(false);
      setEditingEvent(null);
      setSuccessMessage(isEdit ? 'Event updated successfully!' : 'Event created successfully!');
      setIsSuccess(true);
      window.setTimeout(() => setIsSuccess(false), 2500);
      setPendingCreate(null);
      setIsSubmitting(false);
      return true;
    } catch (err) {
      const errorCode = `${err?.code || ''}`.toLowerCase();
      const errorMessage = `${err?.message || ''}`.toLowerCase();
      const isPermissionError =
        errorCode === 'permission-denied' ||
        errorMessage.includes('permission') ||
        errorMessage.includes('insufficient') ||
        errorMessage.includes('missing or insufficient permissions');

      if (isPermissionError) {
        setError('Create/Edit Event is blocked by access rules for this account.');
        setPendingCreate(null);
        setIsSubmitting(false);
        return false;
      }
      setError(err?.message || 'Unable to save event right now. Please try again.');
      setIsSubmitting(false);
      return false;
    }
  };

  useEffect(() => {
    if (!error || !pendingCreate) {
      return;
    }

    const created = state.events.some((event) => {
      const title = `${event.title || ''}`.trim();
      const date = `${event.date || ''}`.trim();
      const time = `${event.time || ''}`.trim();
      const location = `${event.location || ''}`.trim();
      const organizer = `${event.organizer || ''}`.trim();
      return (
        title === pendingCreate.title &&
        date === pendingCreate.date &&
        time === pendingCreate.time &&
        location === pendingCreate.location &&
        organizer === pendingCreate.organizer
      );
    });

    if (created) {
      setError('');
      setSuccessMessage('Event created successfully!');
      setIsSuccess(true);
      window.setTimeout(() => setIsSuccess(false), 2500);
      setPendingCreate(null);
    }
  }, [error, pendingCreate, state.events]);

  const openEditModal = (event) => {
    setEditingEvent(event);
    setModalOpen(true);
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setModalOpen(true);
  };

  const handleCancelEvent = async (eventId, reason) => {
    setError('');
    setIsSuccess(false);
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      await cancelEvent(eventId, reason);
      setModalOpen(false);
      setEditingEvent(null);
      setSuccessMessage('Event cancelled and all users notified.');
      setIsSuccess(true);
      window.setTimeout(() => setIsSuccess(false), 2500);
      setIsSubmitting(false);
      return true;
    } catch (err) {
      const errorCode = `${err?.code || ''}`.toLowerCase();
      const errorMessage = `${err?.message || ''}`.toLowerCase();
      const isPermissionError =
        errorCode === 'permission-denied' ||
        errorMessage.includes('permission') ||
        errorMessage.includes('insufficient') ||
        errorMessage.includes('missing or insufficient permissions');

      if (isPermissionError) {
        setError('Cancel Event is blocked by access rules for this account.');
      } else {
        setError(err?.message || 'Unable to cancel event right now. Please try again.');
      }
      setIsSubmitting(false);
      return false;
    }
  };

  return (
    <>
      {viewingEvent ? (
        <div className="modal-overlay" onClick={() => setViewingEvent(null)}>
          <div className="modal-content" style={{ maxWidth: '760px', width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <div className="ui-card-header" style={{ marginBottom: '0.5rem' }}>
              <h3>Registered Students</h3>
              <button type="button" className="btn ghost-btn" onClick={() => setViewingEvent(null)}>
                Close
              </button>
            </div>
            <p style={{ marginBottom: '1rem', color: 'var(--muted)' }}>
              Event: {viewingEvent.title}
            </p>
            {eventRegistrations.length === 0 ? (
              <div className="empty-note">
                <p>No students have registered for this event yet.</p>
              </div>
            ) : (
              <div className="table-container" style={{ marginTop: 0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Status</th>
                      <th>Attendance Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventRegistrations.map((registration) => (
                      <tr key={registration.id}>
                        <td>{registration.studentName}</td>
                        <td>
                          <span
                            className={`badge ${
                              registration.status === 'Approved'
                                ? 'warn'
                                : registration.status === 'Attended'
                                ? 'attended'
                                : registration.status === 'Rejected'
                                ? 'danger'
                                : 'pending'
                            }`}
                          >
                            {registration.status}
                          </span>
                        </td>
                        <td>{registration.attendanceCode || registration.qrCode || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
      {isModalOpen && (
        <EventFormModal
          event={editingEvent}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveEvent}
          isSubmitting={isSubmitting}
          onCancelEvent={handleCancelEvent}
        />
      )}
      <div className="ui-card">
        <div className="ui-card-header">
          <h3>Manage Events</h3>
        </div>
        <div className="ui-card-content">
          <div className="feed-toolbar">
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '14px', color: 'var(--muted)' }} />
              <input
                type="text"
                placeholder="Search events by title or organizer..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                style={{ paddingLeft: '40px', width: '100%' }}
              />
            </div>
            <button type="button" className="btn primary-btn" onClick={openCreateModal}>
              <PlusCircle size={16} /> Create Event
            </button>
          </div>
          {isSuccess && (
            <div className="badge ok" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
              {successMessage || 'Event saved successfully!'}
            </div>
          )}
          {error && (
            <div className="badge" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
              {error}
            </div>
          )}
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Date</th>
                  <th>Event Type</th>
                  <th>Organizer</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((event) => (
                  <tr key={event.id}>
                    <td>{event.title}</td>
                    <td>{formatDateForDisplay(event.date)}</td>
                    <td>
                      <span className={`badge ${getEventTypeLabel(event.type) === 'External' ? 'warn' : 'ok'}`}>
                        {getEventTypeLabel(event.type)}
                      </span>
                    </td>
                    <td>{event.organizer}</td>
                    <td>
                      <span className={`badge ${event.status === 'published' ? 'ok' : 'muted'}`}>
                        {event.status === 'published' ? 'Published' : event.status === 'cancelled' ? 'Cancelled' : 'Draft'}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="btn icon-btn"
                          onClick={() => setViewingEvent(event)}
                          title="View Registered Students"
                        >
                          <Users size={16} />
                        </button>
                        {canManageEvent(event) ? (
                          <>
                            <button className="btn icon-btn" onClick={() => openEditModal(event)} title="Edit">
                              <Edit size={16} />
                            </button>
                            <button className="btn icon-btn danger" onClick={() => deleteEvent(event.id)} title="Delete">
                              <Trash2 size={16} />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
