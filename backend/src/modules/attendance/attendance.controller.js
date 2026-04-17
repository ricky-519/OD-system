const attendanceService = require('./attendance.service');
const { sendSuccess } = require('../../common/apiResponse');

async function scanQr(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[attendance.controller] POST /attendance/scan-qr');
    const data = await attendanceService.scanQr(req.user, req.body);

    return sendSuccess(res, {
      data,
      meta: { message: 'Attendance marked via QR.' }
    });
  } catch (error) {
    return next(error);
  }
}

async function scanCode(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[attendance.controller] POST /attendance/scan-code');
    const data = await attendanceService.scanCode(req.user, req.body);

    return sendSuccess(res, {
      data,
      meta: { message: 'Attendance marked via code.' }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  scanQr,
  scanCode
};