const express = require('express');

const registrationsController = require('./registrations.controller');
const auth = require('../../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/my', registrationsController.listMyRegistrations);
router.patch('/:registrationId/cancel', registrationsController.cancelRegistration);
router.delete('/:registrationId', registrationsController.deleteRegistration);

module.exports = router;