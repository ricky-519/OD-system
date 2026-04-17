const express = require('express');

const approvalsController = require('./approvals.controller');
const auth = require('../../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/pending', approvalsController.getPendingApprovals);
router.post('/:registrationId/approve', approvalsController.approveRegistration);
router.post('/:registrationId/reject', approvalsController.rejectRegistration);
router.post('/:registrationId/not-attended', approvalsController.markNotAttended);
router.post('/:registrationId/mark-attended-external', approvalsController.markAttendedExternal);

module.exports = router;