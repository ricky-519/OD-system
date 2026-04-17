const approvalsService = require('./approvals.service');
const { sendSuccess } = require('../../common/apiResponse');

async function getPendingApprovals(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[approvals.controller] GET /approvals/pending');
    const data = await approvalsService.getPendingApprovals(req.user);

    return sendSuccess(res, {
      data,
      meta: { count: data.length }
    });
  } catch (error) {
    return next(error);
  }
}

async function approveRegistration(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[approvals.controller] POST /approvals/:registrationId/approve');
    const data = await approvalsService.approveRegistration(req.user, req.params.registrationId);

    return sendSuccess(res, {
      data,
      meta: { message: 'Registration approved successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

async function rejectRegistration(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[approvals.controller] POST /approvals/:registrationId/reject');
    const data = await approvalsService.rejectRegistration(req.user, req.params.registrationId);

    return sendSuccess(res, {
      data,
      meta: { message: 'Registration rejected successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

async function markNotAttended(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[approvals.controller] POST /approvals/:registrationId/not-attended');
    const data = await approvalsService.markNotAttended(req.user, req.params.registrationId);

    return sendSuccess(res, {
      data,
      meta: { message: 'Marked as not attended successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

async function markAttendedExternal(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[approvals.controller] POST /approvals/:registrationId/mark-attended-external');
    const data = await approvalsService.markAttendedExternal(req.user, req.params.registrationId);

    return sendSuccess(res, {
      data,
      meta: { message: 'Marked as attended successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPendingApprovals,
  approveRegistration,
  rejectRegistration,
  markNotAttended,
  markAttendedExternal
};