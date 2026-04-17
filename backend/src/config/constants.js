const ROLES = {
  STUDENT: 'student',
  TEACHER: 'teacher',
  ADMIN: 'admin'
};

const ROLE_VALUES = Object.values(ROLES);

const AUTH = {
  BCRYPT_SALT_ROUNDS: 10,
  JWT_EXPIRES_IN: '7d'
};

const APPROVALS = {
  ATTENDANCE_CODE_DIGITS: 4
};

const ATTENDANCE = {
  METHOD_QR: 'qr',
  METHOD_CODE: 'code'
};

const EVENT_STATUS = {
  PUBLISHED: 'published',
  DRAFT: 'draft',
  CANCELLED: 'cancelled'
};

const REGISTRATION_STATUS = {
  PENDING: 'Pending',
  PENDING_PROOF: 'PendingProof',
  PROOF_SUBMITTED: 'ProofSubmitted',
  APPROVED: 'Approved',
  ATTENDANCE_PROOF_SUBMITTED: 'AttendanceProofSubmitted',
  ATTENDED: 'Attended',
  NOT_ATTENDED: 'NotAttended',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled'
};

module.exports = {
  ROLES,
  ROLE_VALUES,
  AUTH,
  APPROVALS,
  ATTENDANCE,
  EVENT_STATUS,
  REGISTRATION_STATUS
};