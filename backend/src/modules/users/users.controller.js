const usersService = require('./users.service');
const { sendError } = require('../../common/apiResponse');

async function notImplemented(req, res, next) {
  try {
    const result = await usersService.notImplemented();
    return sendError(res, result.error, result.statusCode);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  notImplemented
};