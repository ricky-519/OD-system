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

async function createApprovedRegistration({ teacherToken, studentToken }) {
  const eventRes = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      title: `Attendance Event ${uniqueId('evt')}`,
      description: 'Attendance flow',
      date: new Date(Date.now() + 120 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(eventRes.status, 201);
  const eventId = eventRes.body.data.id;

  const registrationRes = await request(app)
    .post(`/v1/events/${eventId}/register`)
    .set('Authorization', `Bearer ${studentToken}`);

  assert.equal(registrationRes.status, 201);
  const registrationId = registrationRes.body.data.id;

  const approveRes = await request(app)
    .post(`/v1/approvals/${registrationId}/approve`)
    .set('Authorization', `Bearer ${teacherToken}`);

  assert.equal(approveRes.status, 200);

  return {
    eventId,
    registrationId,
    attendanceCode: String(approveRes.body.data.attendance_code),
    qrPayload: approveRes.body.data.qr_code_payload_json
  };
}

test('attendance: scan-code marks Approved registration as Attended', async () => {
  const teacher = await signupAndLogin('teacher', 'Attendance Teacher');
  const student = await signupAndLogin('student', 'Attendance Student');

  const approved = await createApprovedRegistration({
    teacherToken: teacher.token,
    studentToken: student.token
  });

  const scanRes = await request(app)
    .post('/v1/attendance/scan-code')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({ attendanceCode: approved.attendanceCode });

  assert.equal(scanRes.status, 200);
  assert.equal(scanRes.body.data.status, 'Attended');
});

test('attendance: scan-qr validates structured payload and mismatch errors', async () => {
  const teacher = await signupAndLogin('teacher', 'Attendance Teacher QR');
  const student = await signupAndLogin('student', 'Attendance Student QR');

  const approved = await createApprovedRegistration({
    teacherToken: teacher.token,
    studentToken: student.token
  });

  const mismatchRes = await request(app)
    .post('/v1/attendance/scan-qr')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({
      registrationId: approved.registrationId,
      eventId: approved.eventId,
      attendanceCode: '9999'
    });

  assert.equal(mismatchRes.status, 400);
  assert.equal(mismatchRes.body.error.code, 'QR_PAYLOAD_MISMATCH');

  const validQrRes = await request(app)
    .post('/v1/attendance/scan-qr')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send(approved.qrPayload);

  assert.equal(validQrRes.status, 200);
  assert.equal(validQrRes.body.data.status, 'Attended');
});
