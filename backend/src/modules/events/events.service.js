const ApiError = require('../../common/ApiError');
const { ROLES } = require('../../config/constants');
const { getSupabaseClient } = require('../../config/supabase');
const notificationsService = require('../notifications/notifications.service');

const EVENT_STATUS_VALUES = ['published', 'draft', 'cancelled'];

function assertAuthenticatedUser(user) {
  if (!user || !user.userId || !user.role) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
}

function assertCanWriteEvents(user) {
  if (![ROLES.TEACHER, ROLES.ADMIN].includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'Only teacher/admin can modify events.');
  }
}

function parseAndValidateFutureDate(value) {
  const parsed = new Date(value);

  if (!value || Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid date format. Use ISO date string.');
  }

  if (parsed.getTime() <= Date.now()) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Event date must be in the future.');
  }

  return parsed.toISOString();
}

function normalizeCreatePayload(payload = {}) {
  const { title, description = null, date, status = 'draft', external_id = null } = payload;

  if (!title || typeof title !== 'string' || !title.trim()) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'title is required.');
  }

  if (!EVENT_STATUS_VALUES.includes(status)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'status must be one of: published, draft, cancelled.');
  }

  return {
    title: title.trim(),
    description,
    date: parseAndValidateFutureDate(date),
    status,
    external_id,
    is_external: Boolean(external_id)
  };
}

function normalizeUpdatePayload(payload = {}) {
  const updates = {};

  if (Object.prototype.hasOwnProperty.call(payload, 'title')) {
    if (!payload.title || typeof payload.title !== 'string' || !payload.title.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'title cannot be empty.');
    }
    updates.title = payload.title.trim();
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'description')) {
    updates.description = payload.description;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'date')) {
    updates.date = parseAndValidateFutureDate(payload.date);
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'status')) {
    if (!EVENT_STATUS_VALUES.includes(payload.status)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'status must be one of: published, draft, cancelled.');
    }
    updates.status = payload.status;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'external_id')) {
    updates.external_id = payload.external_id;
    updates.is_external = Boolean(payload.external_id);
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'No valid fields provided for update.');
  }

  return updates;
}

async function getOwnedEventOrThrow(user, eventId) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('id', eventId)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch event.', error.message);
  }

  if (!data) {
    throw new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }

  if (data.created_by_id !== user.userId) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only modify events you created.');
  }

  return data;
}

async function createEvent(user, payload) {
  assertAuthenticatedUser(user);
  assertCanWriteEvents(user);
  const supabase = getSupabaseClient();
  const eventPayload = normalizeCreatePayload(payload);

  // eslint-disable-next-line no-console
  console.log('[events.service] createEvent by user:', user.userId);

  const { data, error } = await supabase
    .from('events')
    .insert({
      ...eventPayload,
      created_by_id: user.userId
    })
    .select('*')
    .single();

  if (error) {
    throw new ApiError(500, 'DB_INSERT_ERROR', 'Failed to create event.', error.message);
  }

  const studentIds = await notificationsService.getUserIdsByRole(ROLES.STUDENT);
  await notificationsService.createNotificationsForUsers(studentIds, {
    type: 'event_created',
    title: 'New Event Published',
    message: `A new event is available: ${data.title}`,
    payload_json: {
      eventId: data.id,
      status: data.status
    }
  });

  return data;
}

async function listEvents(user, query = {}) {
  assertAuthenticatedUser(user);
  const supabase = getSupabaseClient();

  let builder = supabase.from('events').select('*').order('date', { ascending: true });

  if (query.status) {
    builder = builder.eq('status', query.status);
  }

  if (query.date) {
    const parsedDate = new Date(query.date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid date filter format.');
    }
    const start = new Date(parsedDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    builder = builder.gte('date', start.toISOString()).lt('date', end.toISOString());
  }

  if (query.search) {
    builder = builder.ilike('title', `%${query.search}%`);
  }

  const { data, error } = await builder;

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to list events.', error.message);
  }

  return data || [];
}

async function getEventById(user, eventId) {
  assertAuthenticatedUser(user);
  const data = await getEventRecordById(eventId);

  return data;
}

async function getEventRecordById(eventId) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.from('events').select('*').eq('id', eventId).maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch event.', error.message);
  }

  if (!data) {
    throw new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }

  return data;
}

async function updateEvent(user, eventId, payload) {
  assertAuthenticatedUser(user);
  assertCanWriteEvents(user);
  await getOwnedEventOrThrow(user, eventId);
  const supabase = getSupabaseClient();
  const updates = normalizeUpdatePayload(payload);

  // eslint-disable-next-line no-console
  console.log('[events.service] updateEvent by user:', user.userId, 'event:', eventId);

  const { data, error } = await supabase
    .from('events')
    .update(updates)
    .eq('id', eventId)
    .select('*')
    .single();

  if (error) {
    throw new ApiError(500, 'DB_UPDATE_ERROR', 'Failed to update event.', error.message);
  }

  return data;
}

async function cancelEvent(user, eventId) {
  assertAuthenticatedUser(user);
  assertCanWriteEvents(user);
  await getOwnedEventOrThrow(user, eventId);
  const supabase = getSupabaseClient();

  // eslint-disable-next-line no-console
  console.log('[events.service] cancelEvent by user:', user.userId, 'event:', eventId);

  const { data, error } = await supabase
    .from('events')
    .update({ status: 'cancelled' })
    .eq('id', eventId)
    .select('*')
    .single();

  if (error) {
    throw new ApiError(500, 'DB_UPDATE_ERROR', 'Failed to cancel event.', error.message);
  }

  const studentIds = await notificationsService.getUserIdsByRole(ROLES.STUDENT);
  await notificationsService.createNotificationsForUsers(studentIds, {
    type: 'event_cancelled',
    title: 'Event Cancelled',
    message: `Event cancelled: ${data.title}`,
    payload_json: {
      eventId: data.id,
      status: data.status
    }
  });

  return data;
}

async function deleteEvent(user, eventId) {
  assertAuthenticatedUser(user);
  assertCanWriteEvents(user);
  await getOwnedEventOrThrow(user, eventId);
  const supabase = getSupabaseClient();

  // eslint-disable-next-line no-console
  console.log('[events.service] deleteEvent by user:', user.userId, 'event:', eventId);

  const { error } = await supabase.from('events').delete().eq('id', eventId);

  if (error) {
    throw new ApiError(500, 'DB_DELETE_ERROR', 'Failed to delete event.', error.message);
  }

  return { deleted: true };
}

module.exports = {
  createEvent,
  listEvents,
  getEventRecordById,
  getEventById,
  updateEvent,
  cancelEvent,
  deleteEvent
};