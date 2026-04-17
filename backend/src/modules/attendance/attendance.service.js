const ApiError = require('../../common/ApiError');
const { getSupabaseClient } = require('../../config/supabase');
const { ROLES, REGISTRATION_STATUS, ATTENDANCE } = require('../../config/constants');
const registrationsService = require('../registrations/registrations.service');
const notificationsService = require('../notifications/notifications.service');

function assertAttendanceMarker(user) {
  if (!user || !user.userId || !user.role) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  if (![ROLES.TEACHER, ROLES.ADMIN].includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'Only teacher/admin can mark attendance.');
  }
}

function validateApprovedStatus(registrationRecord) {
  if (registrationRecord.status !== REGISTRATION_STATUS.APPROVED) {
    throw new ApiError(400, 'INVALID_STATUS', 'Attendance can only be marked when status is Approved.');
  }
}

function validateQrPayload(payload = {}) {
  const { registrationId, eventId, attendanceCode } = payload;

  if (!registrationId || !eventId || !attendanceCode) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'scan-qr payload must include registrationId, eventId, and attendanceCode.'
    );
  }

  return {
    registrationId: String(registrationId),
    eventId: String(eventId),
    attendanceCode: String(attendanceCode)
  };
}

async function logAttendance(registrationRecord, markerUserId, method, payload) {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('attendance_logs').insert({
    registration_id: registrationRecord.id,
    event_id: registrationRecord.event_id,
    marked_by: markerUserId,
    method,
    payload_json: payload
  });

  if (error) {
    throw new ApiError(500, 'DB_INSERT_ERROR', 'Failed to create attendance log.', error.message);
  }
}

async function markAttended(registrationRecord, markerUserId, method, payloadJson) {
  validateApprovedStatus(registrationRecord);

  const updated = await registrationsService.updateRegistrationById(registrationRecord.id, {
    status: REGISTRATION_STATUS.ATTENDED,
    attended_marked_by: markerUserId,
    attended_at: new Date().toISOString()
  });

  await logAttendance(registrationRecord, markerUserId, method, payloadJson);

  const eventRecord = await registrationsService.getEventForRegistration(registrationRecord.event_id);
  await notificationsService.createNotification(registrationRecord.student_id, {
    type: 'attendance_marked',
    title: 'Attendance Marked',
    message: `Your attendance for ${eventRecord.title} has been marked.`,
    payload_json: {
      registrationId: registrationRecord.id,
      eventId: registrationRecord.event_id,
      method,
      status: updated.status
    }
  });

  return updated;
}

async function scanQr(user, payload) {
  assertAttendanceMarker(user);

  const qrPayload = validateQrPayload(payload);

  // eslint-disable-next-line no-console
  console.log('[attendance.service] scanQr by:', user.userId, 'registration:', qrPayload.registrationId);

  const { registration } = await registrationsService.getRegistrationWithEventById(qrPayload.registrationId);

  if (registration.event_id !== qrPayload.eventId) {
    throw new ApiError(400, 'QR_PAYLOAD_MISMATCH', 'eventId does not match registration event.');
  }

  if (registration.attendance_code !== qrPayload.attendanceCode) {
    throw new ApiError(400, 'QR_PAYLOAD_MISMATCH', 'attendanceCode does not match registration record.');
  }

  return markAttended(registration, user.userId, ATTENDANCE.METHOD_QR, qrPayload);
}

async function scanCode(user, payload = {}) {
  assertAttendanceMarker(user);

  if (!payload.attendanceCode) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'attendanceCode is required.');
  }

  const attendanceCode = String(payload.attendanceCode);

  // eslint-disable-next-line no-console
  console.log('[attendance.service] scanCode by:', user.userId, 'code:', attendanceCode);

  const { registration } = await registrationsService.getRegistrationByAttendanceCode(attendanceCode);

  if (registration.attendance_code !== attendanceCode) {
    throw new ApiError(400, 'INVALID_ATTENDANCE_CODE', 'Attendance code does not match registration record.');
  }

  return markAttended(registration, user.userId, ATTENDANCE.METHOD_CODE, {
    attendanceCode
  });
}

module.exports = {
  scanQr,
  scanCode
};