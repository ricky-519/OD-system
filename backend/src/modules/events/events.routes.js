const express = require('express');

const eventsController = require('./events.controller');
const registrationsController = require('../registrations/registrations.controller');
const auth = require('../../middleware/auth');

const router = express.Router();

router.use(auth);

router.post('/', eventsController.createEvent);
router.post('/:eventId/register', registrationsController.registerForEvent);
router.get('/', eventsController.listEvents);
router.get('/:id', eventsController.getEventById);
router.patch('/:id', eventsController.updateEvent);
router.post('/:id/cancel', eventsController.cancelEvent);
router.delete('/:id', eventsController.deleteEvent);

module.exports = router;