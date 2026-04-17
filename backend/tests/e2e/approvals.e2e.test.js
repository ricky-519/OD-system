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

async function createPublishedEvent(teacherToken, titleSuffix = 'A') {
  const createRes = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      title: `Approval Event ${titleSuffix} ${uniqueId('evt')}`,
      description: 'Approval flow event',
      date: new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(createRes.status, 201);
  return createRes.body.data.id;
}

test('approvals: teacher can view pending and approve/reject registration', async () => {
  const teacher = await signupAndLogin('teacher', 'Approval Teacher');
  const student = await signupAndLogin('student', 'Approval Student');

  const eventIdApproved = await createPublishedEvent(teacher.token, 'Approve');
  const regApproved = await request(app)
    .post(`/v1/events/${eventIdApproved}/register`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(regApproved.status, 201);
  const approvedRegId = regApproved.body.data.id;

  const pendingRes = await request(app)
    .get('/v1/approvals/pending')
    .set('Authorization', `Bearer ${teacher.token}`);

  assert.equal(pendingRes.status, 200);
  assert.ok(pendingRes.body.data.some((row) => row.id === approvedRegId));

  const approveRes = await request(app)
    .post(`/v1/approvals/${approvedRegId}/approve`)
    .set('Authorization', `Bearer ${teacher.token}`);

  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.data.status, 'Approved');
  assert.ok(/^\d{4}$/.test(String(approveRes.body.data.attendance_code)));
  assert.equal(approveRes.body.data.qr_code_payload_json.registrationId, approvedRegId);
  assert.equal(approveRes.body.data.qr_code_payload_json.eventId, eventIdApproved);

  const eventIdRejected = await createPublishedEvent(teacher.token, 'Reject');
  const regRejected = await request(app)
    .post(`/v1/events/${eventIdRejected}/register`)
    .set('Authorization', `Bearer ${student.token}`);

  assert.equal(regRejected.status, 201);
  const rejectRegId = regRejected.body.data.id;

  const rejectRes = await request(app)
    .post(`/v1/approvals/${rejectRegId}/reject`)
    .set('Authorization', `Bearer ${teacher.token}`);

  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.body.data.status, 'Rejected');
});
