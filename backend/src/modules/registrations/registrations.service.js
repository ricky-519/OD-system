const ApiError = require('../../common/ApiError');
const { getSupabaseClient } = require('../../config/supabase');
const { ROLES, EVENT_STATUS, REGISTRATION_STATUS } = require('../../config/constants');
const eventsService = require('../events/events.service');
const notificationsService = require('../notifications/notifications.service');

function assertStudent(user) {
  if (!user || !user.userId || !user.role) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  if (user.role !== ROLES.STUDENT) {
    throw new ApiError(403, 'FORBIDDEN', 'Only students can perform registration actions.');
  }
}

function getInitialStatusForEvent(eventRecord) {
  return eventRecord.is_external ? REGISTRATION_STATUS.PENDING_PROOF : REGISTRATION_STATUS.PENDING;
}

function isLikelyUrl(value) {
  return /^https?:\/\//i.test(String(value || '').trim());
}

function extractProofUrl(value, fieldName) {
  if (value == null) {
    return null;
  }

  const fieldLabel = fieldName || 'proof';

  if (typeof value === 'string') {
    const normalized = value.trim();
    if (!normalized) {
      return null;
    }

    if (!isLikelyUrl(normalized)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `${fieldLabel} must be a full public URL (http/https).`
      );
    }

    return normalized;
  }

  if (typeof value === 'object') {
    const candidate = value.publicUrl || value.url || value.downloadUrl || value.proofValue || null;
    if (!candidate) {
      return null;
    }

    return extractProofUrl(candidate, fieldLabel);
  }

  throw new ApiError(400, 'VALIDATION_ERROR', `${fieldLabel} must be a valid URL string.`);
}

function normalizeProofUpdateFields(updates = {}) {
  const normalized = { ...updates };

  if (Object.prototype.hasOwnProperty.call(normalized, 'registration_proof_value')) {
    normalized.registration_proof_value = extractProofUrl(
      normalized.registration_proof_value,
      'registration_proof_value'
    );
  }

  if (Object.prototype.hasOwnProperty.call(normalized, 'attendance_proof_value')) {
    normalized.attendance_proof_value = extractProofUrl(
      normalized.attendance_proof_value,
      'attendance_proof_value'
    );
  }

  if (Object.prototype.hasOwnProperty.call(normalized, 'registrationProof')) {
    normalized.registration_proof_value = extractProofUrl(
      normalized.registrationProof,
      'registration_proof_value'
    );
    delete normalized.registrationProof;
  }

  if (Object.prototype.hasOwnProperty.call(normalized, 'attendanceProof')) {
    normalized.attendance_proof_value = extractProofUrl(
      normalized.attendanceProof,
      'attendance_proof_value'
    );
    delete normalized.attendanceProof;
  }

  return normalized;
}

async function getOwnedRegistrationOrThrow(studentId, registrationId) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .eq('id', registrationId)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch registration.', error.message);
  }

  if (!data) {
    throw new ApiError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found.');
  }

  if (data.student_id !== studentId) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only access your own registrations.');
  }

  return data;
}

async function getEventForRegistration(eventId) {
  return eventsService.getEventRecordById(eventId);
}

async function getRegistrationWithEventById(registrationId) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .eq('id', registrationId)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch registration.', error.message);
  }

  if (!data) {
    throw new ApiError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found.');
  }

  const eventRecord = await getEventForRegistration(data.event_id);

  return {
    registration: data,
    event: eventRecord
  };
}

async function updateRegistrationById(registrationId, updates) {
  const supabase = getSupabaseClient();
  const normalizedUpdates = normalizeProofUpdateFields(updates);

  const { data, error } = await supabase
    .from('registrations')
    .update(normalizedUpdates)
    .eq('id', registrationId)
    .select('*')
    .single();

  if (error) {
    throw new ApiError(500, 'DB_UPDATE_ERROR', 'Failed to update registration.', error.message);
  }

  return data;
}

async function getRegistrationByAttendanceCode(attendanceCode) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .eq('attendance_code', attendanceCode)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch registration by attendance code.', error.message);
  }

  if (!data) {
    throw new ApiError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found for provided attendance code.');
  }

  const eventRecord = await getEventForRegistration(data.event_id);

  return {
    registration: data,
    event: eventRecord
  };
}

async function registerForEvent(user, eventId, payload = {}) {
  assertStudent(user);
  const supabase = getSupabaseClient();

  // eslint-disable-next-line no-console
  console.log('[registrations.service] registerForEvent student:', user.userId, 'event:', eventId);

  const eventRecord = await eventsService.getEventRecordById(eventId);

  if (eventRecord.status !== EVENT_STATUS.PUBLISHED) {
    throw new ApiError(400, 'EVENT_NOT_PUBLISHED', 'Student can register only for published events.');
  }

  const { data: existing, error: existingError } = await supabase
    .from('registrations')
    .select('id')
    .eq('event_id', eventId)
    .eq('student_id', user.userId)
    .maybeSingle();

  if (existingError) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to verify existing registration.', existingError.message);
  }

  if (existing) {
    throw new ApiError(409, 'DUPLICATE_REGISTRATION', 'You are already registered for this event.');
  }

  const registrationProofUrl = extractProofUrl(payload.registration_proof_value || payload.registrationProof, 'registration_proof_value');
  const attendanceProofUrl = extractProofUrl(payload.attendance_proof_value || payload.attendanceProof, 'attendance_proof_value');

  const { data, error } = await supabase
    .from('registrations')
    .insert({
      event_id: eventId,
      student_id: user.userId,
      status: getInitialStatusForEvent(eventRecord),
      registration_proof_value: registrationProofUrl,
      attendance_proof_value: attendanceProofUrl,
      qr_code_payload_json: null,
      attendance_code: null
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'DUPLICATE_REGISTRATION', 'You are already registered for this event.');
    }
    throw new ApiError(500, 'DB_INSERT_ERROR', 'Failed to create registration.', error.message);
  }

  await notificationsService.createNotificationsForUsers([user.userId, eventRecord.created_by_id], {
    type: 'registration_created',
    title: 'Registration Created',
    message: `Registration created for event ${eventRecord.title}.`,
    payload_json: {
      registrationId: data.id,
      eventId: eventRecord.id,
      studentId: user.userId
    }
  });

  return data;
}

async function listMyRegistrations(user) {
  assertStudent(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .eq('student_id', user.userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to list registrations.', error.message);
  }

  return data || [];
}

async function cancelRegistration(user, registrationId) {
  assertStudent(user);
  const supabase = getSupabaseClient();
  const ownedRegistration = await getOwnedRegistrationOrThrow(user.userId, registrationId);
  const eventRecord = await getEventForRegistration(ownedRegistration.event_id);

  // eslint-disable-next-line no-console
  console.log('[registrations.service] cancelRegistration student:', user.userId, 'registration:', registrationId);

  const { data, error } = await supabase
    .from('registrations')
    .update({
      status: REGISTRATION_STATUS.CANCELLED,
      attendance_proof_value: null,
      qr_code_payload_json: null,
      attendance_code: null,
      attended_marked_by: null,
      attended_at: null
    })
    .eq('id', registrationId)
    .eq('student_id', user.userId)
    .select('*')
    .single();

  if (error) {
    throw new ApiError(500, 'DB_UPDATE_ERROR', 'Failed to cancel registration.', error.message);
  }

  await notificationsService.createNotificationsForUsers([user.userId, eventRecord.created_by_id], {
    type: 'registration_cancelled',
    title: 'Registration Cancelled',
    message: `Registration was cancelled for event ${eventRecord.title}.`,
    payload_json: {
      registrationId: data.id,
      eventId: eventRecord.id,
      studentId: user.userId
    }
  });

  return data;
}

async function deleteRegistration(user, registrationId) {
  assertStudent(user);
  const supabase = getSupabaseClient();
  const ownedRegistration = await getOwnedRegistrationOrThrow(user.userId, registrationId);
  const eventRecord = await getEventForRegistration(ownedRegistration.event_id);

  // eslint-disable-next-line no-console
  console.log('[registrations.service] deleteRegistration student:', user.userId, 'registration:', registrationId);

  const { error } = await supabase
    .from('registrations')
    .delete()
    .eq('id', registrationId)
    .eq('student_id', user.userId);

  if (error) {
    throw new ApiError(500, 'DB_DELETE_ERROR', 'Failed to delete registration.', error.message);
  }

  await notificationsService.createNotificationsForUsers([user.userId, eventRecord.created_by_id], {
    type: 'registration_deleted',
    title: 'Registration Deleted',
    message: `Registration was deleted for event ${eventRecord.title}.`,
    payload_json: {
      registrationId,
      eventId: eventRecord.id,
      studentId: user.userId
    }
  });

  return { deleted: true };
}

module.exports = {
  registerForEvent,
  listMyRegistrations,
  cancelRegistration,
  deleteRegistration,
  getEventForRegistration,
  getRegistrationWithEventById,
  updateRegistrationById,
  getRegistrationByAttendanceCode
};