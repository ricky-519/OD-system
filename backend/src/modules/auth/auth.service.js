const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const ApiError = require('../../common/ApiError');
const env = require('../../config/env');
const { AUTH } = require('../../config/constants');
const usersService = require('../users/users.service');

const PUBLIC_SIGNUP_ROLES = ['student', 'teacher'];

function validateSignupInput(payload = {}) {
  const { email, password, role, full_name, profile = {} } = payload;

  if (!email || !password || !role || !full_name) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'email, password, role, and full_name are required.');
  }

  if (!PUBLIC_SIGNUP_ROLES.includes(role)) {
    throw new ApiError(
      403,
      'ROLE_NOT_ALLOWED',
      'Public signup is available only for student and teacher accounts. Admin accounts must be provisioned by an administrator.'
    );
  }

  if (typeof password !== 'string' || password.length < 6) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'password must be at least 6 characters long.');
  }

  if (typeof profile !== 'object' || profile === null || Array.isArray(profile)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'profile must be a JSON object.');
  }

  return {
    email: String(email).trim().toLowerCase(),
    password,
    role,
    fullName: String(full_name).trim(),
    profile
  };
}

function validateLoginInput(payload = {}) {
  const { email, password } = payload;

  if (!email || !password) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'email and password are required.');
  }

  return {
    email: String(email).trim().toLowerCase(),
    password: String(password)
  };
}

function buildTokenPayload(user) {
  return {
    userId: user.id,
    email: user.email,
    role: user.role
  };
}

async function signup(payload) {
  const { email, password, role, fullName, profile } = validateSignupInput(payload);

  // eslint-disable-next-line no-console
  console.log('[auth.service] signup attempt:', email);

  const existingUser = await usersService.findByEmail(email);
  if (existingUser) {
    throw new ApiError(409, 'DUPLICATE_EMAIL', 'A user with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, AUTH.BCRYPT_SALT_ROUNDS);

  const createdUser = await usersService.createUser({
    email,
    passwordHash,
    role,
    fullName,
    profile
  });

  return {
    id: createdUser.id,
    email: createdUser.email,
    role: createdUser.role,
    full_name: createdUser.full_name,
    profile_json: createdUser.profile_json || {},
    created_at: createdUser.created_at
  };
}

async function login(payload) {
  const { email, password } = validateLoginInput(payload);

  // eslint-disable-next-line no-console
  console.log('[auth.service] login attempt:', email);

  const user = await usersService.findByEmail(email);

  if (!user || !user.password_hash) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const isValidPassword = await bcrypt.compare(password, user.password_hash);

  if (!isValidPassword) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const token = jwt.sign(buildTokenPayload(user), env.jwtSecret, { expiresIn: env.jwtExpiresIn });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      profile_json: user.profile_json || {}
    }
  };
}

async function getCurrentUser(authUser) {
  if (!authUser || !authUser.userId) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  const user = await usersService.findById(authUser.userId);
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid authentication token.');
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    full_name: user.full_name,
    profile_json: user.profile_json || {},
    created_at: user.created_at
  };
}

module.exports = {
  signup,
  login,
  getCurrentUser
};
