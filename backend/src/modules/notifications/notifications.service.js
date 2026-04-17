const ApiError = require('../../common/ApiError');
const { getSupabaseClient } = require('../../config/supabase');
const { ROLES } = require('../../config/constants');

function assertAuthenticatedUser(user) {
  if (!user || !user.userId) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
}

async function createNotification(recipientId, payload = {}) {
  const supabase = getSupabaseClient();
  const {
    type = 'generic',
    title = 'Notification',
    message = '',
    payload_json = {}
  } = payload;

  const { data, error } = await supabase
    .from('notifications')
    .insert({
      recipient_id: recipientId,
      type,
      title,
      message,
      payload_json
    })
    .select('*')
    .single();

  if (error) {
    throw new ApiError(500, 'DB_INSERT_ERROR', 'Failed to create notification.', error.message);
  }

  return data;
}

async function createNotificationsForUsers(recipientIds = [], payload = {}) {
  const uniqueIds = [...new Set(recipientIds.filter(Boolean))];

  if (uniqueIds.length === 0) {
    return [];
  }

  return Promise.all(uniqueIds.map((id) => createNotification(id, payload)));
}

async function getUserIdsByRole(role) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.from('users').select('id').eq('role', role);

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch users by role.', error.message);
  }

  return (data || []).map((row) => row.id);
}

async function listMyNotifications(user) {
  assertAuthenticatedUser(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', user.userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to list notifications.', error.message);
  }

  return data || [];
}

async function markNotificationRead(user, notificationId) {
  assertAuthenticatedUser(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId)
    .eq('recipient_id', user.userId)
    .select('*')
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_UPDATE_ERROR', 'Failed to mark notification as read.', error.message);
  }

  if (!data) {
    throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found for current user.');
  }

  return data;
}

async function markAllNotificationsRead(user) {
  assertAuthenticatedUser(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('recipient_id', user.userId)
    .select('id');

  if (error) {
    throw new ApiError(500, 'DB_UPDATE_ERROR', 'Failed to mark all notifications as read.', error.message);
  }

  return {
    updatedCount: (data || []).length
  };
}

async function deleteNotification(user, notificationId) {
  assertAuthenticatedUser(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId)
    .eq('recipient_id', user.userId)
    .select('id');

  if (error) {
    throw new ApiError(500, 'DB_DELETE_ERROR', 'Failed to delete notification.', error.message);
  }

  if (!data || data.length === 0) {
    throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found for current user.');
  }

  return { deleted: true };
}

async function clearAllNotifications(user) {
  assertAuthenticatedUser(user);
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('notifications')
    .delete()
    .eq('recipient_id', user.userId)
    .select('id');

  if (error) {
    throw new ApiError(500, 'DB_DELETE_ERROR', 'Failed to clear notifications.', error.message);
  }

  return {
    deletedCount: (data || []).length
  };
}

module.exports = {
  createNotification,
  createNotificationsForUsers,
  getUserIdsByRole,
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
  ROLES
};