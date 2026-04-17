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

test('rbac: student forbidden on event writes, approvals, and attendance marking', async () => {
  const teacher = await signupAndLogin('teacher', 'RBAC Teacher');
  const student = await signupAndLogin('student', 'RBAC Student');

  const eventWrite = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${student.token}`)
    .send({
      title: `RBAC Event ${uniqueId('evt')}`,
      date: new Date(Date.now() + 192 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(eventWrite.status, 403);
  assert.equal(eventWrite.body.error.code, 'FORBIDDEN');

  const teacherEvent = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({
      title: `RBAC Teacher Event ${uniqueId('evt')}`,
      date: new Date(Date.now() + 216 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(teacherEvent.status, 201);

  const registration = await request(app)
    .post(`/v1/events/${teacherEvent.body.data.id}/register`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(registration.status, 201);
  const registrationId = registration.body.data.id;

  const approveAttempt = await request(app)
    .post(`/v1/approvals/${registrationId}/approve`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(approveAttempt.status, 403);
  assert.equal(approveAttempt.body.error.code, 'FORBIDDEN');

  const attendanceAttempt = await request(app)
    .post('/v1/attendance/scan-code')
    .set('Authorization', `Bearer ${student.token}`)
    .send({ attendanceCode: '1234' });

  assert.equal(attendanceAttempt.status, 403);
  assert.equal(attendanceAttempt.body.error.code, 'FORBIDDEN');
});
