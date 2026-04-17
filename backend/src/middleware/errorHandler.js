const ApiError = require('../common/ApiError');
const { sendError } = require('../common/apiResponse');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ApiError) {
    return sendError(
      res,
      {
        code: err.code,
        message: err.message,
        details: err.details
      },
      err.statusCode
    );
  }

  // eslint-disable-next-line no-console
  console.error(err);

  return sendError(
    res,
    {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
      details: null
    },
    500
  );
}

module.exports = errorHandler;