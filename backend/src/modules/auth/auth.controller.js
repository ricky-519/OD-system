const authService = require('./auth.service');
const { sendSuccess } = require('../../common/apiResponse');

async function signup(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[auth.controller] POST /signup');
    const user = await authService.signup(req.body);

    return sendSuccess(
      res,
      {
        data: user,
        meta: { message: 'Signup successful' }
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[auth.controller] POST /login');
    const payload = await authService.login(req.body);

    return sendSuccess(res, {
      data: payload,
      meta: { message: 'Login successful' }
    });
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    // eslint-disable-next-line no-console
    console.log('[auth.controller] GET /me');
    const user = await authService.getCurrentUser(req.user);

    return sendSuccess(res, {
      data: user,
      meta: {}
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  signup,
  login,
  me
};