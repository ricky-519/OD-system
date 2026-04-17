const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../src/app');

function uniqueId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

async function signupAndLogin(role, fullName) {
  const email = `${uniqueId(role)}@example.com`;

  await request(app).post('/v1/auth/signup').send({
    email,
    password: '123456',
    role,
    full_name: fullName
  });

  const loginRes = await request(app).post('/v1/auth/login').send({
    email,
    password: '123456'
  });

  return {
    token: loginRes.body.data.token
  };
}

async function createPublishedEvent(teacherToken) {
  const createRes = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      title: `Registration Event ${uniqueId('evt')}`,
      description: 'Registration flow event',
      date: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(createRes.status, 201);
  return createRes.body.data.id;
}

test('registrations: student can register/list/cancel/delete own registration', async () => {
  const teacher = await signupAndLogin('teacher', 'Reg Teacher');
  const student = await signupAndLogin('student', 'Reg Student');

  const eventId = await createPublishedEvent(teacher.token);

  const registerRes = await request(app)
    .post(`/v1/events/${eventId}/register`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(registerRes.status, 201);
  assert.equal(registerRes.body.success, true);
  assert.equal(registerRes.body.data.status, 'Pending');
  const registrationId = registerRes.body.data.id;

  const duplicateRes = await request(app)
    .post(`/v1/events/${eventId}/register`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(duplicateRes.status, 409);
  assert.equal(duplicateRes.body.error.code, 'DUPLICATE_REGISTRATION');

  const myRes = await request(app)
    .get('/v1/registrations/my')
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(myRes.status, 200);
  assert.ok(myRes.body.data.some((row) => row.id === registrationId));

  const cancelRes = await request(app)
    .patch(`/v1/registrations/${registrationId}/cancel`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.status, 'Cancelled');

  const deleteRes = await request(app)
    .delete(`/v1/registrations/${registrationId}`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(deleteRes.status, 200);
  assert.equal(deleteRes.body.data.deleted, true);
});

test('registrations: registration_proof_value must be full URL when provided', async () => {
  const teacher = await signupAndLogin('teacher', 'Reg Teacher Proof URL');
  const student = await signupAndLogin('student', 'Reg Student Proof URL');

  const eventIdA = await createPublishedEvent(teacher.token);
  const invalidRes = await request(app)
    .post(`/v1/events/${eventIdA}/register`)
    .set('Authorization', `Bearer ${student.token}`)
    .send({ registration_proof_value: 'FILE:proof.pdf' });

  assert.equal(invalidRes.status, 400);
  assert.equal(invalidRes.body.error.code, 'VALIDATION_ERROR');

  const eventIdB = await createPublishedEvent(teacher.token);
  const validUrl = 'https://example.com/proofs/sample-proof.pdf';
  const validRes = await request(app)
    .post(`/v1/events/${eventIdB}/register`)
    .set('Authorization', `Bearer ${student.token}`)
    .send({ registration_proof_value: validUrl });

  assert.equal(validRes.status, 201);
  assert.equal(validRes.body.data.registration_proof_value, validUrl);
});
