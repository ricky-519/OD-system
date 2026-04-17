import React from 'react';
import { X } from 'lucide-react';

function parseEventTime(timeValue) {
  const raw = `${timeValue || ''}`.trim();
  if (!raw) {
    return { hour: '09', minute: '00', meridiem: 'AM' };
  }

  const twelveHour = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (twelveHour) {
    const hour = Number(twelveHour[1]);
    const minute = twelveHour[2];
    const meridiem = twelveHour[3].toUpperCase();
    if (hour >= 1 && hour <= 12) {
      return { hour: `${hour}`.padStart(2, '0'), minute, meridiem };
    }
  }

  const twentyFourHour = raw.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (twentyFourHour) {
    const hour24 = Number(twentyFourHour[1]);
    const minute = twentyFourHour[2];
    const meridiem = hour24 >= 12 ? 'PM' : 'AM';
    const hour12 = hour24 % 12 || 12;
    return { hour: `${hour12}`.padStart(2, '0'), minute, meridiem };
  }

  return { hour: '09', minute: '00', meridiem: 'AM' };
}

export default function EventForm({ event, onSave, onClose, isSubmitting, onCancelEvent }) {
  const parsedTime = React.useMemo(() => parseEventTime(event?.time), [event?.time]);
  const minEventDate = React.useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    const day = `${now.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);
  const [formData, setFormData] = React.useState({
    title: event?.title || '',
    description: event?.description || '',
    date: event?.date || '',
    type: event?.type || 'Internal',
    location: event?.location || '',
    timeHour: parsedTime.hour,
    timeMinute: parsedTime.minute,
    timeMeridiem: parsedTime.meridiem,
  });
  const [formError, setFormError] = React.useState('');
  const [cancelReason, setCancelReason] = React.useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormError('');
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (isSubmitting) {
      return;
    }

    if (!formData.timeHour || !formData.timeMinute || !formData.timeMeridiem) {
      setFormError('Please select a valid event time.');
      return;
    }

    const formattedTime = `${formData.timeHour}:${formData.timeMinute} ${formData.timeMeridiem}`;
    onSave({
      ...event,
      ...formData,
      time: formattedTime,
    });
  };

  const handleCancelEvent = async () => {
    if (isSubmitting) {
      return;
    }

    const reason = `${cancelReason || ''}`.trim();
    if (!reason) {
      setFormError('Please provide a cancellation reason.');
      return;
    }

    setFormError('');
    if (onClose) {
      onClose();
    }
    await onCancelEvent?.(event?.id, reason);
  };

  return (
    <form onSubmit={handleSubmit} className="event-form-container">
      <div className="event-form-header">
        <h2>{event?.id ? 'Edit Event' : 'Create New Event'}</h2>
        {onClose && (
          <button type="button" onClick={onClose} className="btn icon-btn" aria-label="Close">
            <X size={20} />
          </button>
        )}
      </div>

      <div className="form-grid">
        <div className="form-group full-width">
          <label htmlFor="title">Event Title</label>
          <input
            id="title"
            name="title"
            type="text"
            value={formData.title}
            onChange={handleChange}
            placeholder="e.g., Annual Tech Symposium"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="date">Date</label>
          <input
            id="date"
            name="date"
            type="date"
            value={formData.date}
            onChange={handleChange}
            min={minEventDate}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="time">Time</label>
          <div className="time-input-row">
            <select
              id="time"
              name="timeHour"
              value={formData.timeHour}
              onChange={handleChange}
              required
            >
              {Array.from({ length: 12 }, (_, index) => {
                const hour = `${index + 1}`.padStart(2, '0');
                return (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                );
              })}
            </select>
            <span className="time-separator">:</span>
            <select name="timeMinute" value={formData.timeMinute} onChange={handleChange} required>
              {Array.from({ length: 60 }, (_, index) => {
                const minute = `${index}`.padStart(2, '0');
                return (
                  <option key={minute} value={minute}>
                    {minute}
                  </option>
                );
              })}
            </select>
            <select name="timeMeridiem" value={formData.timeMeridiem} onChange={handleChange} required>
              <option value="AM">AM</option>
              <option value="PM">PM</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="type">Event Type</label>
          <select id="type" name="type" value={formData.type} onChange={handleChange}>
            <option value="Internal">Internal</option>
            <option value="External">External</option>
            <option value="Club">Club</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="location">Location</label>
          <input
            id="location"
            name="location"
            type="text"
            value={formData.location}
            onChange={handleChange}
            placeholder="e.g., Main Auditorium"
            required
          />
        </div>

        <div className="form-group full-width">
          <label htmlFor="description">Event Description</label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe the event, objectives, and prerequisites..."
            rows="4"
            required
          />
        </div>

        {event?.id ? (
          <div className="form-group full-width cancel-event-section">
            <label htmlFor="cancelReason">Cancellation Reason</label>
            <textarea
              id="cancelReason"
              name="cancelReason"
              value={cancelReason}
              onChange={(e) => {
                setFormError('');
                setCancelReason(e.target.value);
              }}
              placeholder="If this event must be cancelled, mention the reason here..."
              rows="3"
            />
            <p className="cancel-event-hint">This will mark the event as cancelled and notify all users.</p>
            <button
              type="button"
              className="btn ghost-btn danger cancel-event-btn"
              onClick={handleCancelEvent}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Cancelling...' : 'Cancel Event'}
            </button>
          </div>
        ) : null}
      </div>

      {formError ? <p className="form-error">{formError}</p> : null}

      <div className="form-actions">
        {onClose && (
          <button type="button" className="btn ghost-btn" onClick={onClose}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn primary-btn" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : event?.id ? 'Update Event' : 'Create Event'}
        </button>
      </div>
    </form>
  );
}
