const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../src/app');
const { REGISTRATION_STATUS } = require('../../src/config/constants');
const { canTransition } = require('../../src/common/statusTransitions');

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

async function createEventAndRegistration(teacherToken, studentToken) {
  const eventRes = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      title: `Status Event ${uniqueId('evt')}`,
      description: 'Status rules flow',
      date: new Date(Date.now() + 240 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(eventRes.status, 201);
  const eventId = eventRes.body.data.id;

  const registrationRes = await request(app)
    .post(`/v1/events/${eventId}/register`)
    .set('Authorization', `Bearer ${studentToken}`);

  assert.equal(registrationRes.status, 201);

  return {
    eventId,
    registrationId: registrationRes.body.data.id
  };
}

test('status rules: registration enum is complete and transitions map stays frontend-compatible', () => {
  const expectedStatuses = [
    'Pending',
    'PendingProof',
    'ProofSubmitted',
    'Approved',
    'AttendanceProofSubmitted',
    'Attended',
    'NotAttended',
    'Rejected',
    'Cancelled'
  ];

  assert.deepEqual(Object.values(REGISTRATION_STATUS), expectedStatuses);

  assert.equal(canTransition('Pending', 'Approved'), true);
  assert.equal(canTransition('Pending', 'Rejected'), true);
  assert.equal(canTransition('Pending', 'Cancelled'), true);
  assert.equal(canTransition('Approved', 'Attended'), true);
  assert.equal(canTransition('Approved', 'NotAttended'), true);
  assert.equal(canTransition('Rejected', 'Approved'), false);
  assert.equal(canTransition('Cancelled', 'Approved'), false);
});

test('status rules: attendance allowed only in Approved and blocked for non-Approved statuses', async () => {
  const teacher = await signupAndLogin('teacher', 'Status Teacher');
  const student = await signupAndLogin('student', 'Status Student');

  // Pending -> scan-code should fail.
  const pendingFlow = await createEventAndRegistration(teacher.token, student.token);
  const pendingScan = await request(app)
    .post('/v1/attendance/scan-code')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({ attendanceCode: '0000' });
  assert.ok([400, 404].includes(pendingScan.status));

  // Rejected -> scan-code should fail.
  const rejectedFlow = await createEventAndRegistration(teacher.token, student.token);
  const rejectedRes = await request(app)
    .post(`/v1/approvals/${rejectedFlow.registrationId}/reject`)
    .set('Authorization', `Bearer ${teacher.token}`);
  assert.equal(rejectedRes.status, 200);

  const rejectedScan = await request(app)
    .post('/v1/attendance/scan-code')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({ attendanceCode: String(rejectedRes.body.data.attendance_code || '1111') });
  assert.ok([400, 404].includes(rejectedScan.status));

  // Cancelled -> scan-qr should fail because status is not Approved.
  const cancelledFlow = await createEventAndRegistration(teacher.token, student.token);
  const cancelledRes = await request(app)
    .patch(`/v1/registrations/${cancelledFlow.registrationId}/cancel`)
    .set('Authorization', `Bearer ${student.token}`);
  assert.equal(cancelledRes.status, 200);

  const cancelledScan = await request(app)
    .post('/v1/attendance/scan-qr')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({
      registrationId: cancelledFlow.registrationId,
      eventId: cancelledFlow.eventId,
      attendanceCode: '1234'
    });
  assert.ok([400, 404].includes(cancelledScan.status));

  // Approved -> scan-code should pass and mark Attended.
  const approvedFlow = await createEventAndRegistration(teacher.token, student.token);
  const approvedRes = await request(app)
    .post(`/v1/approvals/${approvedFlow.registrationId}/approve`)
    .set('Authorization', `Bearer ${teacher.token}`);
  assert.equal(approvedRes.status, 200);

  const approvedScan = await request(app)
    .post('/v1/attendance/scan-code')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({ attendanceCode: String(approvedRes.body.data.attendance_code) });

  assert.equal(approvedScan.status, 200);
  assert.equal(approvedScan.body.data.status, 'Attended');

  // Already Attended -> second scan should fail with INVALID_STATUS.
  const secondScan = await request(app)
    .post('/v1/attendance/scan-code')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({ attendanceCode: String(approvedRes.body.data.attendance_code) });

  assert.equal(secondScan.status, 400);
  assert.equal(secondScan.body.error.code, 'INVALID_STATUS');
});
