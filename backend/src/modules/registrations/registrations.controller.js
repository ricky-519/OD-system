const registrationsService = require('./registrations.service');
const { sendSuccess } = require('../../common/apiResponse');

async function registerForEvent(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[registrations.controller] POST /events/:eventId/register');
    const data = await registrationsService.registerForEvent(req.user, req.params.eventId, req.body || {});

    return sendSuccess(
      res,
      {
        data,
        meta: { message: 'Registered successfully' }
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

async function listMyRegistrations(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[registrations.controller] GET /registrations/my');
    const data = await registrationsService.listMyRegistrations(req.user);

    return sendSuccess(res, {
      data,
      meta: { count: data.length }
    });
  } catch (error) {
    return next(error);
  }
}

async function cancelRegistration(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[registrations.controller] PATCH /registrations/:registrationId/cancel');
    const data = await registrationsService.cancelRegistration(req.user, req.params.registrationId);

    return sendSuccess(res, {
      data,
      meta: { message: 'Registration cancelled successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteRegistration(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[registrations.controller] DELETE /registrations/:registrationId');
    await registrationsService.deleteRegistration(req.user, req.params.registrationId);

    return sendSuccess(res, {
      data: { deleted: true },
      meta: { message: 'Registration deleted successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  registerForEvent,
  listMyRegistrations,
  cancelRegistration,
  deleteRegistration
};