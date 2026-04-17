import { useState, useMemo } from 'react';
import { Edit, PlusCircle } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import EventForm from '../../components/EventForm';

function EventFormModal({ event, onClose, onSave }) {
  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '600px', width: '100%' }}>
        <EventForm 
          event={event} 
          onSave={async (data) => {
            const didSave = await onSave(data);
            if (didSave) {
              onClose();
            }
          }} 
          onClose={onClose} 
        />
      </div>
    </div>
  );
}

export default function PostEvent() {
  const { state, addEvent, updateEvent } = useAppContext();
  const [isModalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const myPostedEvents = useMemo(
    () =>
      state.events.filter((event) => {
        const ownerId = `${event.createdById || ''}`.trim();
        if (ownerId) {
          return ownerId === state.auth.user?.id;
        }

        const organizer = `${event.organizer || ''}`.trim().toLowerCase();
        const userName = `${state.auth.user?.name || ''}`.trim().toLowerCase();
        return Boolean(organizer && userName && organizer === userName);
      }),
    [state.events, state.auth.user?.id, state.auth.user?.name]
  );

  const handleSaveEvent = async (eventData) => {
    setError('');
    setIsSuccess(false);
    try {
      if (eventData.id) {
        await updateEvent(eventData.id, {
          ...eventData,
          organizer: state.auth.user?.name,
        });
      } else {
        await addEvent({
          ...eventData,
          organizer: state.auth.user?.name,
        });
      }
      setIsSuccess(true);
      window.setTimeout(() => setIsSuccess(false), 2500);
      return true;
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError('Create/Edit Event is blocked by access rules for this account.');
        return false;
      }
      setError('Unable to save event right now. Please try again.');
      return false;
    }
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setModalOpen(true);
  };

  const openEditModal = (event) => {
    setEditingEvent(event);
    setModalOpen(true);
  };

  return (
    <>
      {isModalOpen && (
        <EventFormModal
          event={editingEvent}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveEvent}
        />
      )}
      <div className="ui-card">
        <div className="ui-card-header">
          <h3>My Posted Events</h3>
          <button className="btn primary" onClick={openCreateModal}><PlusCircle size={16} /> Create New</button>
        </div>
        <div className="ui-card-content">
          {isSuccess ? (
            <div className="badge ok" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
              Event created successfully!
            </div>
          ) : null}
          {error ? (
            <div className="badge" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
              {error}
            </div>
          ) : null}
          {myPostedEvents.length === 0 ? (
             <div className="empty-note">
              <p>You have not created any events yet.</p>
            </div>
          ) : (
            <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {myPostedEvents.map(event => (
                  <tr key={event.id}>
                    <td>{event.title}</td>
                    <td>{event.date}</td>
                    <td>
                      <span className={`badge ${event.status === 'published' ? 'ok' : 'muted'}`}>
                        {event.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button className="btn" onClick={() => openEditModal(event)}><Edit size={16} /> Edit</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
