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
    email,
    token: loginRes.body.data.token
  };
}

test('events: teacher can create/list/get/update/cancel/delete own event', async () => {
  const teacher = await signupAndLogin('teacher', 'Events Teacher');
  const eventTitle = `E2E Event ${uniqueId('evt')}`;

  const createRes = await request(app)
    .post('/v1/events')
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({
      title: eventTitle,
      description: 'E2E events flow',
      date: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      status: 'published'
    });

  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.success, true);
  assert.equal(createRes.body.data.title, eventTitle);
  const eventId = createRes.body.data.id;

  const listRes = await request(app)
    .get('/v1/events')
    .set('Authorization', `Bearer ${teacher.token}`);
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.success, true);
  assert.ok(Array.isArray(listRes.body.data));
  assert.ok(listRes.body.data.some((eventRow) => eventRow.id === eventId));

  const getRes = await request(app)
    .get(`/v1/events/${eventId}`)
    .set('Authorization', `Bearer ${teacher.token}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.id, eventId);

  const updateRes = await request(app)
    .patch(`/v1/events/${eventId}`)
    .set('Authorization', `Bearer ${teacher.token}`)
    .send({ title: `${eventTitle} Updated` });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.data.title, `${eventTitle} Updated`);

  const cancelRes = await request(app)
    .post(`/v1/events/${eventId}/cancel`)
    .set('Authorization', `Bearer ${teacher.token}`);
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.status, 'cancelled');

  const deleteRes = await request(app)
    .delete(`/v1/events/${eventId}`)
    .set('Authorization', `Bearer ${teacher.token}`);
  assert.equal(deleteRes.status, 200);
  assert.equal(deleteRes.body.data.deleted, true);
});
