const express = require('express');

const notificationsController = require('./notifications.controller');
const auth = require('../../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', notificationsController.listNotifications);
router.patch('/read-all', notificationsController.markAllRead);
router.patch('/:notificationId/read', notificationsController.markOneRead);
router.delete('/:notificationId', notificationsController.deleteOne);
router.delete('/', notificationsController.clearAll);

module.exports = router;