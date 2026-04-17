import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useAppContext } from '../../context/AppContext';

function isLikelyUrl(value) {
  return /^https?:\/\//i.test(`${value || ''}`.trim());
}

function isBlobUrl(value) {
  return /^blob:/i.test(`${value || ''}`.trim());
}

function resolveProofUrl(proof) {
  if (!proof) {
    return '';
  }

  if (typeof proof === 'string') {
    return proof.trim();
  }

  if (typeof proof === 'object') {
    const value =
      proof.downloadUrl || proof.publicUrl || proof.url || proof.proofValue || proof.registration_proof_value || '';
    return `${value || ''}`.trim();
  }

  return '';
}

function guessFileType(url) {
  const normalized = `${url || ''}`.toLowerCase();
  if (/\.(png|jpg|jpeg|gif|webp|bmp|svg)(\?|#|$)/i.test(normalized) || normalized.startsWith('data:image/')) {
    return 'image';
  }
  if (/\.(pdf)(\?|#|$)/i.test(normalized) || normalized.startsWith('data:application/pdf')) {
    return 'pdf';
  }
  return 'file';
}

function ProofDisplay({ label, proof }) {
  const proofUrl = resolveProofUrl(proof);
  if (!proofUrl) {
    return null;
  }

  const canOpen = isLikelyUrl(proofUrl) || isBlobUrl(proofUrl);
  const fileType = guessFileType(proofUrl);

  if (!canOpen) {
    return (
      <span className="badge muted" title={proofUrl}>
        {label}: {proofUrl.slice(0, 24)}{proofUrl.length > 24 ? '...' : ''}
      </span>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '0.4rem' }}>
      {fileType === 'image' ? (
        <a className="btn ghost-btn" href={proofUrl} target="_blank" rel="noreferrer">
          View {label}
        </a>
      ) : (
        <a className="btn ghost-btn" href={proofUrl} target="_blank" rel="noreferrer">
          View {label}
        </a>
      )}
      {fileType === 'image' ? (
        <a href={proofUrl} target="_blank" rel="noreferrer" title={`Open ${label} in new tab`}>
          <img
            src={proofUrl}
            alt={`${label} preview`}
            style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: '0.5rem', border: '1px solid #d8dee8' }}
          />
        </a>
      ) : null}
      {fileType === 'pdf' ? <span className="badge muted">PDF</span> : null}
    </div>
  );
}

export default function Approvals() {
  const { state, updateRegistrationStatus } = useAppContext();
  const pendingRegistrations = state.approvals;
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleStatusUpdate = async (registrationId, status) => {
    setError('');
    setMessage('');
    try {
      await updateRegistrationStatus(registrationId, status);
      if (status === 'Attended') {
        setMessage('Attendance marked after certificate verification.');
      } else if (status === 'NotAttended') {
        setMessage('Marked as Not Attended. Student has been notified to submit proof again.');
      } else {
        setMessage(`Registration ${status.toLowerCase()} successfully.`);
      }
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setError('Approve/Reject is blocked by access rules for this account.');
        return;
      }
      setError(err?.message || 'Unable to update approval right now. Please try again.');
    }
  };

  return (
    <div className="ui-card">
      <div className="ui-card-header">
        <h3>Pending Approvals</h3>
      </div>
      <div className="ui-card-content">
        {message ? (
          <div className="badge ok" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="badge" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {error}
          </div>
        ) : null}
        {pendingRegistrations.length === 0 ? (
          <div className="empty-note">
            <p>No pending approvals at this time.</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Event</th>
                  <th>Event Type</th>
                  <th>Status</th>
                  <th>Proofs</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingRegistrations.map((reg) => {
                  const event = state.events.find((e) => e.id === reg.eventId);
                  const eventType = `${event?.type || reg.eventType || ''}`.toLowerCase();
                  const isExternal = eventType === 'external';
                  const eventTypeLabel = isExternal ? 'External' : eventType === 'club' ? 'Club' : 'Internal';
                  const canApprove = (!isExternal && reg.status === 'Pending') || (isExternal && reg.status === 'ProofSubmitted');
                  const canReject = ['Pending', 'ProofSubmitted'].includes(reg.status);
                  const canMarkAttended = isExternal && reg.status === 'AttendanceProofSubmitted';
                  const canMarkNotAttended = isExternal && reg.status === 'AttendanceProofSubmitted';
                  return (
                    <tr key={reg.id}>
                      <td>{reg.studentName}</td>
                      <td>{event?.title || 'Unknown'}</td>
                      <td>
                        <span className={`badge ${isExternal ? 'warn' : 'ok'}`}>
                          {eventTypeLabel}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${reg.status === 'Pending' ? 'pending' : reg.status === 'ProofSubmitted' || reg.status === 'AttendanceProofSubmitted' ? 'warn' : 'muted'}`}>
                          {reg.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <ProofDisplay label="Registration Proof" proof={reg.registrationProof || reg.registration_proof_value} />
                          <ProofDisplay label="Attendance Proof" proof={reg.attendanceProof || reg.attendance_proof_value} />
                          {isExternal && !resolveProofUrl(reg.registrationProof || reg.registration_proof_value) && !resolveProofUrl(reg.attendanceProof || reg.attendance_proof_value) ? (
                            <span className="badge muted">No Proof Uploaded</span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {canApprove ? (
                            <button className="btn primary-btn" onClick={() => handleStatusUpdate(reg.id, 'Approved')} style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem' }}>
                              <Check size={16} /> Approve
                            </button>
                          ) : null}
                          {canReject ? (
                            <button className="btn ghost-btn danger" onClick={() => handleStatusUpdate(reg.id, 'Rejected')} style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem' }}>
                              <X size={16} /> Reject
                            </button>
                          ) : null}
                          {canMarkAttended ? (
                            <button className="btn primary-btn" onClick={() => handleStatusUpdate(reg.id, 'Attended')} style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem' }}>
                              <Check size={16} /> Mark Attended
                            </button>
                          ) : null}
                          {canMarkNotAttended ? (
                            <button className="btn ghost-btn danger" onClick={() => handleStatusUpdate(reg.id, 'NotAttended')} style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem' }}>
                              <X size={16} /> Mark Not Attended
                            </button>
                          ) : null}
                          {isExternal && reg.status === 'Pending' ? (
                            <span className="badge muted">Waiting for student proof upload</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
