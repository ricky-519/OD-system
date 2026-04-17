const notificationsService = require('./notifications.service');
const { sendSuccess } = require('../../common/apiResponse');

async function listNotifications(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[notifications.controller] GET /notifications');
    const data = await notificationsService.listMyNotifications(req.user);

    return sendSuccess(res, {
      data,
      meta: { count: data.length }
    });
  } catch (error) {
    return next(error);
  }
}

async function markOneRead(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[notifications.controller] PATCH /notifications/:notificationId/read');
    const data = await notificationsService.markNotificationRead(req.user, req.params.notificationId);

    return sendSuccess(res, {
      data,
      meta: { message: 'Notification marked as read.' }
    });
  } catch (error) {
    return next(error);
  }
}

async function markAllRead(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[notifications.controller] PATCH /notifications/read-all');
    const data = await notificationsService.markAllNotificationsRead(req.user);

    return sendSuccess(res, {
      data,
      meta: { message: 'All notifications marked as read.' }
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteOne(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[notifications.controller] DELETE /notifications/:notificationId');
    await notificationsService.deleteNotification(req.user, req.params.notificationId);

    return sendSuccess(res, {
      data: { deleted: true },
      meta: { message: 'Notification deleted.' }
    });
  } catch (error) {
    return next(error);
  }
}

async function clearAll(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[notifications.controller] DELETE /notifications');
    const data = await notificationsService.clearAllNotifications(req.user);

    return sendSuccess(res, {
      data,
      meta: { message: 'All notifications deleted.' }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listNotifications,
  markOneRead,
  markAllRead,
  deleteOne,
  clearAll
};