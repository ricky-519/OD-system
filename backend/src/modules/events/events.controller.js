const eventsService = require('./events.service');
const { sendSuccess } = require('../../common/apiResponse');

async function createEvent(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[events.controller] POST /events');
    const data = await eventsService.createEvent(req.user, req.body);
    return sendSuccess(
      res,
      {
        data,
        meta: { message: 'Event created successfully' }
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

async function listEvents(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[events.controller] GET /events');
    const data = await eventsService.listEvents(req.user, req.query);
    return sendSuccess(res, {
      data,
      meta: { count: data.length }
    });
  } catch (error) {
    return next(error);
  }
}

async function getEventById(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[events.controller] GET /events/:id');
    const data = await eventsService.getEventById(req.user, req.params.id);
    return sendSuccess(res, {
      data,
      meta: {}
    });
  } catch (error) {
    return next(error);
  }
}

async function updateEvent(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[events.controller] PATCH /events/:id');
    const data = await eventsService.updateEvent(req.user, req.params.id, req.body);
    return sendSuccess(res, {
      data,
      meta: { message: 'Event updated successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

async function cancelEvent(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[events.controller] POST /events/:id/cancel');
    const data = await eventsService.cancelEvent(req.user, req.params.id);
    return sendSuccess(res, {
      data,
      meta: { message: 'Event cancelled successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteEvent(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[events.controller] DELETE /events/:id');
    await eventsService.deleteEvent(req.user, req.params.id);
    return sendSuccess(res, {
      data: { deleted: true },
      meta: { message: 'Event deleted successfully' }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createEvent,
  listEvents,
  getEventById,
  updateEvent,
  cancelEvent,
  deleteEvent
};