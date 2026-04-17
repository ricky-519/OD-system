const express = require('express');

const healthRoutes = require('./health.routes');
const authRoutes = require('../../modules/auth/auth.routes');
const usersRoutes = require('../../modules/users/users.routes');
const eventsRoutes = require('../../modules/events/events.routes');
const registrationsRoutes = require('../../modules/registrations/registrations.routes');
const approvalsRoutes = require('../../modules/approvals/approvals.routes');
const attendanceRoutes = require('../../modules/attendance/attendance.routes');
const notificationsRoutes = require('../../modules/notifications/notifications.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/events', eventsRoutes);
router.use('/registrations', registrationsRoutes);
router.use('/approvals', approvalsRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/notifications', notificationsRoutes);

module.exports = router;