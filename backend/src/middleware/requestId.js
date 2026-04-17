const { randomUUID } = require('crypto');

function requestId(req, res, next) {
  const headerRequestId = req.headers['x-request-id'];
  const requestIdValue = headerRequestId || randomUUID();

  res.locals.requestId = requestIdValue;
  res.setHeader('x-request-id', requestIdValue);

  next();
}

module.exports = requestId;