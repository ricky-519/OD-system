const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../src/app');

function uniqueId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

async function signupUser({ role, fullName, email, password = '123456' }) {
  const response = await request(app).post('/v1/auth/signup').send({
    email,
    password,
    role,
    full_name: fullName
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.role, role);

  return response.body.data;
}

async function loginUser({ email, password = '123456' }) {
  const response = await request(app).post('/v1/auth/login').send({ email, password });
  return response;
}

test('auth: signup -> login -> me flow works', async () => {
  const id = uniqueId('auth_student');
  const email = `${id}@example.com`;

  await signupUser({ role: 'student', fullName: 'Auth Student', email });

  const loginRes = await loginUser({ email });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.body.success, true);
  assert.ok(loginRes.body.data.token);
  assert.equal(loginRes.body.data.user.email, email);

  const meRes = await request(app)
    .get('/v1/auth/me')
    .set('Authorization', `Bearer ${loginRes.body.data.token}`);

  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.success, true);
  assert.equal(meRes.body.data.email, email);
  assert.equal(meRes.body.data.role, 'student');
});

test('auth: login fails with wrong password', async () => {
  const id = uniqueId('auth_teacher');
  const email = `${id}@example.com`;

  await signupUser({ role: 'teacher', fullName: 'Auth Teacher', email, password: '123456' });

  const badLogin = await loginUser({ email, password: 'wrong-password' });

  assert.equal(badLogin.status, 401);
  assert.equal(badLogin.body.success, false);
  assert.equal(badLogin.body.error.code, 'INVALID_CREDENTIALS');
});

test('auth: /me fails without token', async () => {
  const meRes = await request(app).get('/v1/auth/me');

  assert.equal(meRes.status, 401);
  assert.equal(meRes.body.success, false);
  assert.equal(meRes.body.error.code, 'UNAUTHORIZED');
});
