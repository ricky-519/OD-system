function sendSuccess(res, options = {}, statusCode = 200) {
  const { data = {}, meta = {} } = options;

  return res.status(statusCode).json({
    success: true,
    data,
    meta,
    requestId: res.locals.requestId || null
  });
}

function sendError(res, options = {}, statusCode = 500) {
  const {
    code = 'INTERNAL_SERVER_ERROR',
    message = 'Something went wrong',
    details = null
  } = options;

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details
    },
    requestId: res.locals.requestId || null
  });
}

module.exports = {
  sendSuccess,
  sendError
};