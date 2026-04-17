import { useMemo, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';

const getStatusProps = (status, isExternal) => {
  switch (status) {
    case 'Approved':
      return {
        className: 'warn',
        icon: <Check size={14} />,
        label: 'Approved',
      };
    case 'Attended':
      return {
        className: 'attended',
        icon: <Check size={14} />,
        label: 'Attended',
      };
    case 'Pending':
      return { className: 'pending', icon: <Clock size={14} />, label: 'Pending' };
    case 'PendingProof':
      return { className: 'pending', icon: <Clock size={14} />, label: 'Pending Proof' };
    case 'ProofSubmitted':
      return { className: 'pending', icon: <Clock size={14} />, label: 'Proof Submitted' };
    case 'AttendanceProofSubmitted':
      return { className: 'pending', icon: <Clock size={14} />, label: 'Attendance Proof Submitted' };
    case 'NotAttended':
      return { className: 'danger', icon: <X size={14} />, label: 'Not Attended' };
    case 'Cancelled':
      return { className: 'muted', icon: <X size={14} />, label: 'Cancelled' };
    case 'Rejected':
      return { className: 'danger', icon: <X size={14} />, label: 'Rejected' };
    default:
      return { className: 'muted', icon: null, label: status || 'Unknown' };
  }
};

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

export default function MyRegistrations() {
  const { state, uploadRegistrationProof, uploadAttendanceProof, cancelRegistration, deleteRegistration } = useAppContext();
  const [uploadError, setUploadError] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');
  const [uploadingKey, setUploadingKey] = useState('');
  const [proofFiles, setProofFiles] = useState({});
  const [fileInputVersions, setFileInputVersions] = useState({});

  const buildProofPayloadFromFile = (file) => {
    if (!file) {
      return null;
    }

    return {
      publicUrl: URL.createObjectURL(file),
      fileName: `${file.name || 'proof'}`.slice(0, 120),
      mimeType: `${file.type || 'application/octet-stream'}`.slice(0, 80),
      size: Number(file.size || 0),
    };
  };

  const handleCancelRegistration = async (registrationId) => {
    setUploadError('');
    setUploadMessage('');

    try {
      await cancelRegistration(registrationId);
      setUploadMessage('Registration cancelled successfully.');
    } catch (err) {
      setUploadError(err?.message || 'Unable to cancel registration right now.');
    }
  };

  const handleDeleteRegistration = async (registrationId) => {
    setUploadError('');
    setUploadMessage('');

    try {
      await deleteRegistration(registrationId);
      setUploadMessage('Registration deleted successfully.');
    } catch (err) {
      setUploadError(err?.message || 'Unable to delete registration right now.');
    }
  };

  const myRegistrations = useMemo(
    () =>
      state.registrations.filter(
        (r) =>
          r.studentId === state.auth.user?.id ||
          (!r.studentId && r.studentName === state.auth.user?.name),
      ),
    [state.registrations, state.auth.user?.id, state.auth.user?.name]
  );

  const handleProofUpload = async (registrationId, proofKind) => {
    const key = `${registrationId}-${proofKind}`;
    const proofPayload = buildProofPayloadFromFile(proofFiles[key]);
    if (!proofPayload) {
      setUploadError('Please choose a file before submitting proof.');
      return;
    }

    setUploadError('');
    setUploadMessage('');
    setUploadingKey(key);
    const timeoutId = window.setTimeout(() => {
      setUploadingKey('');
      setUploadError('Submission is taking too long. Please retry.');
    }, 35000);

    try {
      if (proofKind === 'registration') {
        await uploadRegistrationProof(registrationId, proofPayload);
        setUploadMessage('Registration proof submitted. Teacher verification is pending.');
      } else {
        await uploadAttendanceProof(registrationId, proofPayload);
        setUploadMessage('Attendance proof submitted. Teacher verification is pending.');
      }
      setProofFiles((prev) => ({ ...prev, [key]: null }));
      setFileInputVersions((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    } catch (err) {
      setUploadError(err?.message || 'Unable to submit proof right now.');
    } finally {
      window.clearTimeout(timeoutId);
      setUploadingKey('');
    }
  };

  return (
    <div className="ui-card">
      <div className="ui-card-header">
        <h3>My Registrations</h3>
      </div>
      <div className="ui-card-content">
        {uploadMessage ? (
          <div className="badge ok" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {uploadMessage}
          </div>
        ) : null}
        {uploadError ? (
          <div className="badge" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            {uploadError}
          </div>
        ) : null}
        {myRegistrations.length === 0 ? (
          <div className="empty-note">
            <p>You haven't registered for any events yet.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="my-registrations-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Date</th>
                  <th>Event Type</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {myRegistrations.map((reg) => {
                  const event = state.events.find((e) => e.id === reg.eventId);
                  const isExternal = `${event?.type || reg.eventType || ''}`.toLowerCase() === 'external';
                  const statusProps = getStatusProps(reg.status, isExternal);
                  const canUploadRegistrationProof = isExternal && ['PendingProof', 'Rejected'].includes(reg.status);
                  const canUploadAttendanceProof = isExternal && reg.status === 'Approved';
                  const canCancelCurrentRegistration = !['Attended', 'Cancelled'].includes(reg.status);
                  return (
                    <tr key={reg.id}>
                      <td>{event?.title || 'Unknown Event'}</td>
                      <td>{formatDateForDisplay(event?.date)}</td>
                      <td>
                        <span className={`badge registration-pill ${isExternal ? 'warn' : 'ok'}`}>
                          {getEventTypeLabel(event?.type || reg.eventType)}
                        </span>
                      </td>
                      <td>
                        <span className={`badge registration-pill registration-status-badge ${statusProps.className}`}>
                          {statusProps.icon}
                          {statusProps.label}
                        </span>
                      </td>
                      <td>
                        <div className="actions-cell">
                          {/* Proof status indicators */}
                          {reg.registrationProof?.proofValue && (
                            <div className="badge-display registration-pill" title={reg.registrationProof.proofValue}>
                              <span className="badge-label">Registration Proof Submitted</span>
                            </div>
                          )}
                          {reg.attendanceProof?.proofValue && (
                            <div className="badge-display registration-pill" title={reg.attendanceProof.proofValue}>
                              <span className="badge-label">Attendance Proof Submitted</span>
                            </div>
                          )}

                          {/* Conditional action buttons */}
                          {canUploadRegistrationProof && (
                            <div className="proof-upload-action">
                              <input
                                key={`file-${reg.id}-registration-${fileInputVersions[`${reg.id}-registration`] || 0}`}
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                onChange={(e) =>
                                  setProofFiles((prev) => ({
                                    ...prev,
                                    [`${reg.id}-registration`]: e.target.files?.[0] || null,
                                  }))
                                }
                              />
                              {proofFiles[`${reg.id}-registration`] ? (
                                <div className="badge registration-pill" style={{ width: 'fit-content' }}>
                                  {proofFiles[`${reg.id}-registration`].name}
                                </div>
                              ) : null}
                              <button
                                className="btn primary-btn"
                                type="button"
                                onClick={() => handleProofUpload(reg.id, 'registration')}
                                disabled={uploadingKey === `${reg.id}-registration`}
                              >
                                {uploadingKey === `${reg.id}-registration` ? 'Submitting...' : 'Submit'}
                              </button>
                            </div>
                          )}

                          {canUploadAttendanceProof && (
                            <div className="proof-upload-action">
                              <input
                                key={`file-${reg.id}-attendance-${fileInputVersions[`${reg.id}-attendance`] || 0}`}
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                onChange={(e) =>
                                  setProofFiles((prev) => ({
                                    ...prev,
                                    [`${reg.id}-attendance`]: e.target.files?.[0] || null,
                                  }))
                                }
                              />
                              {proofFiles[`${reg.id}-attendance`] ? (
                                <div className="badge registration-pill" style={{ width: 'fit-content' }}>
                                  {proofFiles[`${reg.id}-attendance`].name}
                                </div>
                              ) : null}
                              <button
                                className="btn primary-btn"
                                type="button"
                                onClick={() => handleProofUpload(reg.id, 'attendance')}
                                disabled={uploadingKey === `${reg.id}-attendance`}
                              >
                                {uploadingKey === `${reg.id}-attendance` ? 'Submitting...' : 'Submit'}
                              </button>
                            </div>
                          )}

                          {canCancelCurrentRegistration && (
                            <button
                              className="btn ghost-btn info registration-pill"
                              type="button"
                              onClick={() => handleCancelRegistration(reg.id)}
                            >
                              Cancel Registration
                            </button>
                          )}
                          <button
                            className="btn ghost-btn danger registration-pill"
                            type="button"
                            onClick={() => handleDeleteRegistration(reg.id)}
                          >
                            Delete
                          </button>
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
