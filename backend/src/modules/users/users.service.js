const ApiError = require('../../common/ApiError');
const { getSupabaseClient } = require('../../config/supabase');

async function notImplemented() {
  return {
    statusCode: 501,
    error: {
      code: 'NOT_IMPLEMENTED',
      message: 'Users module is scaffolded and will be implemented in a later step.',
      details: null
    }
  };
}

async function findByEmail(email) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('users')
    .select('id, email, password_hash, role, full_name, profile_json, created_at')
    .eq('email', email)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch user by email.', error.message);
  }

  return data;
}

async function findById(id) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('users')
    .select('id, email, role, full_name, profile_json, created_at')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'DB_QUERY_ERROR', 'Failed to fetch user by id.', error.message);
  }

  return data;
}

async function createUser(payload) {
  const supabase = getSupabaseClient();

  const insertPayload = {
    email: payload.email,
    password_hash: payload.passwordHash,
    role: payload.role,
    full_name: payload.fullName,
    profile_json: payload.profile && typeof payload.profile === 'object' ? payload.profile : {},
    created_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('users')
    .insert(insertPayload)
    .select('id, email, role, full_name, profile_json, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'DUPLICATE_EMAIL', 'A user with this email already exists.');
    }
    throw new ApiError(500, 'DB_INSERT_ERROR', 'Failed to create user.', error.message);
  }

  return data;
}

module.exports = {
  notImplemented,
  findByEmail,
  findById,
  createUser
};
