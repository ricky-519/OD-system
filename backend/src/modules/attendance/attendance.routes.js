const express = require('express');

const attendanceController = require('./attendance.controller');
const auth = require('../../middleware/auth');

const router = express.Router();

router.use(auth);

router.post('/scan-qr', attendanceController.scanQr);
router.post('/scan-code', attendanceController.scanCode);

module.exports = router;