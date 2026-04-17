import { useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useAppContext } from '../../context/AppContext';

export default function StudentQR() {
  const { state } = useAppContext();

  const approvedRegistrations = useMemo(
    () =>
      state.registrations.filter(
        (r) =>
          r.status === 'Approved' &&
          r.qrData &&
          (r.studentId === state.auth.user?.id || (!r.studentId && r.studentName === state.auth.user?.name)),
      ),
    [state.registrations, state.auth.user?.id, state.auth.user?.name]
  );

  return (
    <div className="ui-card">
      <div className="ui-card-header">
        <h3>My QR Code</h3>
      </div>
      <div className="ui-card-content">
        {approvedRegistrations.length > 0 ? (
          <div className="qr-list">
            {approvedRegistrations.map((registration) => {
              const event = state.events.find((item) => item.id === registration.eventId);
              const qrPayload = JSON.stringify({
                registrationId: registration.qrData.registrationId,
                studentId: registration.qrData.studentId,
                eventId: registration.qrData.eventId,
                token: registration.qrData.token,
              });

              return (
                <div key={registration.id} className="qr-box qr-detail-box">
                  <QRCodeSVG value={qrPayload} size={220} level="Q" />
                  <div className="qr-meta">
                    <h4>{event?.title || 'Event'}</h4>
                    <p>{event?.date || 'N/A'} | {event?.time || 'Time not specified'}</p>
                    <p className="qr-code-value">4-digit code: {registration.qrCode || 'Not assigned'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-note">
            <p>You have no approved registrations to show.</p>
          </div>
        )}
      </div>
    </div>
  );
}
