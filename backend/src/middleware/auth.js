const jwt = require('jsonwebtoken');

const ApiError = require('../common/ApiError');
const env = require('../config/env');

function auth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header.'));
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Missing authentication token.'));
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);

    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role
    };

    // eslint-disable-next-line no-console
    console.log('[auth.middleware] token verified for user:', req.user.email);
    return next();
  } catch (error) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.'));
  }
}

module.exports = auth;