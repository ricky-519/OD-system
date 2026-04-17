import React from 'react';
import EventForm from '../../components/EventForm';

export default function EventFormModal({ event, onClose, onSave, isSubmitting, onCancelEvent }) {
  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '600px', width: '100%' }}>
        <EventForm 
          event={event} 
          onSave={async (data) => {
            onClose();
            await onSave(data);
          }} 
          onClose={onClose} 
          isSubmitting={isSubmitting}
          onCancelEvent={onCancelEvent}
        />
      </div>
    </div>
  );
}
