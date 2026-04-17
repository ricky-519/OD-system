const ApiError = require('../../common/ApiError');
const { canTransition } = require('../../common/statusTransitions');
const { getSupabaseClient } = require('../../config/supabase');
const { ROLES, REGISTRATION_STATUS, APPROVALS } = require('../../config/constants');
const registrationsService = require('../registrations/registrations.service');
const notificationsService = require('../notifications/notifications.service');

function assertApprover(user) {
  if (!user || !user.userId || !user.role) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  if (![ROLES.TEACHER, ROLES.ADMIN].includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'Only teacher/admin can perform approval actions.');
  }
}

function generateAttendanceCode() {
  const min = 10 ** (APPROVALS.ATTENDANCE_CODE_DIGITS - 1);
  const max = 10 ** APPROVALS.ATTENDANCE_CODE_DIGITS - 1;
  return String(Math.floor(Math.random() * (max - min + 1)) + min);
}

function assertApprovalTransition(registrationRecord, eventRecord, targetStatus) {
  const isExternal = Boolean(eventRecord.is_external);

  if (targetStatus === REGISTRATION_STATUS.APPROVED || targetStatus === REGISTRATION_STATUS.REJECTED) {
    const expectedCurrent = isExternal ? REGISTRATION_STATUS.PROOF_SUBMITTED : REGISTRATION_STATUS.PENDING;

    if (registrationRecord.status !== expectedCurrent) {
      throw new ApiError(
        400,
        'INVALID_STATUS_TRANSITION',
        `Invalid transition for ${isExternal ? 'external' : 'non-external'} event. Expected ${expectedCurrent}.`
      );
    }
  } else if (targetStatus === REGISTRATION_STATUS.NOT_ATTENDED || targetStatus === REGISTRATION_STATUS.ATTENDED) {
    if (!isExternal) {
      throw new ApiError(400, 'INVALID_STATUS_TRANSITION', 'This action is supported only for external events.');
    }

    if (registrationRecord.status !== REGISTRATION_STATUS.ATTENDANCE_PROOF_SUBMITTED) {
      throw new ApiError(
        400,
        'INVALID_STATUS_TRANSITION',
        'Registration must be AttendanceProofSubmitted for this action.'
      );
    }
  }

  if (!canTransition(registrationRecord.status, targetStatus)) {
    throw new ApiError(400, 'INVALID_STATUS_TRANSITION', `Cannot transition from ${registrationRecord.status} to ${targetStatus}.`);
  }
}

async function getPendingApprovals(user) {
  assertApprover(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .in('status', [REGISTRATION_STATUS.PENDING, REGISTRATION_STATUS.PROOF_SUBMITTED])
    .order('created_at', { ascending: true });

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch pending approvals.', error.message);
  }

  const rows = data || [];
  const enriched = await Promise.all(
    rows.map(async (registrationRecord) => {
      const eventRecord = await registrationsService.getEventForRegistration(registrationRecord.event_id);

      const isValidPending =
        (!eventRecord.is_external && registrationRecord.status === REGISTRATION_STATUS.PENDING) ||
        (eventRecord.is_external && registrationRecord.status === REGISTRATION_STATUS.PROOF_SUBMITTED);

      if (!isValidPending) {
        return null;
      }

      return {
        ...registrationRecord,
        event: {
          id: eventRecord.id,
          title: eventRecord.title,
          is_external: eventRecord.is_external,
          date: eventRecord.date,
          status: eventRecord.status
        }
      };
    })
  );

  return enriched.filter(Boolean);
}

async function approveRegistration(user, registrationId) {
  assertApprover(user);

  const { registration: registrationRecord, event: eventRecord } =
    await registrationsService.getRegistrationWithEventById(registrationId);

  assertApprovalTransition(registrationRecord, eventRecord, REGISTRATION_STATUS.APPROVED);

  const updatePayload = {
    status: REGISTRATION_STATUS.APPROVED,
    approved_by: user.userId,
    approved_at: new Date().toISOString()
  };

  if (!eventRecord.is_external) {
    const attendanceCode = generateAttendanceCode();
    updatePayload.attendance_code = attendanceCode;
    updatePayload.qr_code_payload_json = {
      registrationId: registrationRecord.id,
      eventId: registrationRecord.event_id,
      attendanceCode
    };
  }

  const updated = await registrationsService.updateRegistrationById(registrationId, updatePayload);

  await notificationsService.createNotification(registrationRecord.student_id, {
    type: 'approval_approved',
    title: 'Registration Approved',
    message: `Your registration for ${eventRecord.title} has been approved.`,
    payload_json: {
      registrationId: updated.id,
      eventId: eventRecord.id,
      status: updated.status
    }
  });

  return updated;
}

async function rejectRegistration(user, registrationId) {
  assertApprover(user);

  const { registration: registrationRecord, event: eventRecord } =
    await registrationsService.getRegistrationWithEventById(registrationId);

  assertApprovalTransition(registrationRecord, eventRecord, REGISTRATION_STATUS.REJECTED);

  const updated = await registrationsService.updateRegistrationById(registrationId, {
    status: REGISTRATION_STATUS.REJECTED,
    approved_by: user.userId,
    approved_at: new Date().toISOString(),
    attendance_code: null,
    qr_code_payload_json: null
  });

  await notificationsService.createNotification(registrationRecord.student_id, {
    type: 'approval_rejected',
    title: 'Registration Rejected',
    message: `Your registration for ${eventRecord.title} has been rejected.`,
    payload_json: {
      registrationId: updated.id,
      eventId: eventRecord.id,
      status: updated.status
    }
  });

  return updated;
}

async function markNotAttended(user, registrationId) {
  assertApprover(user);

  const { registration: registrationRecord, event: eventRecord } =
    await registrationsService.getRegistrationWithEventById(registrationId);

  assertApprovalTransition(registrationRecord, eventRecord, REGISTRATION_STATUS.NOT_ATTENDED);

  const updated = await registrationsService.updateRegistrationById(registrationId, {
    status: REGISTRATION_STATUS.NOT_ATTENDED,
    attended_marked_by: user.userId,
    attended_at: new Date().toISOString()
  });

  await notificationsService.createNotification(registrationRecord.student_id, {
    type: 'attendance_not_attended',
    title: 'Attendance Marked: Not Attended',
    message: `Your attendance for ${eventRecord.title} was marked as not attended.`,
    payload_json: {
      registrationId: updated.id,
      eventId: eventRecord.id,
      status: updated.status
    }
  });

  return updated;
}

async function markAttendedExternal(user, registrationId) {
  assertApprover(user);

  const { registration: registrationRecord, event: eventRecord } =
    await registrationsService.getRegistrationWithEventById(registrationId);

  assertApprovalTransition(registrationRecord, eventRecord, REGISTRATION_STATUS.ATTENDED);

  const updated = await registrationsService.updateRegistrationById(registrationId, {
    status: REGISTRATION_STATUS.ATTENDED,
    attended_marked_by: user.userId,
    attended_at: new Date().toISOString()
  });

  await notificationsService.createNotification(registrationRecord.student_id, {
    type: 'attendance_attended',
    title: 'Attendance Marked: Attended',
    message: `Your attendance for ${eventRecord.title} was marked as attended.`,
    payload_json: {
      registrationId: updated.id,
      eventId: eventRecord.id,
      status: updated.status
    }
  });

  return updated;
}

module.exports = {
  getPendingApprovals,
  approveRegistration,
  rejectRegistration,
  markNotAttended,
  markAttendedExternal
};