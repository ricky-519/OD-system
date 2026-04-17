import { useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import EventForm from '../../components/EventForm';

export default function CreateEvent() {
  const { state, addEvent } = useAppContext();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (formData) => {
    setIsSubmitting(true);
    setError('');
    try {
      await addEvent({
        ...formData,
        organizer: state.auth.user?.name,
      });
      setIsSubmitting(false);
      setIsSuccess(true);
      setTimeout(() => setIsSuccess(false), 3000);
    } catch {
      setIsSubmitting(false);
      setError('Unable to create event right now. Please try again.');
    }
  };

  return (
    <div className="ui-card" style={{ maxWidth: '800px', margin: '2rem auto' }}>
      <div className="ui-card-content">
        <EventForm onSave={handleSave} isSubmitting={isSubmitting} />
        {isSuccess && (
          <div className="badge ok" style={{ marginTop: '1rem', width: 'fit-content' }}>
            Event created successfully!
          </div>
        )}
        {error && (
          <div className="badge" style={{ marginTop: '1rem', width: 'fit-content' }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
