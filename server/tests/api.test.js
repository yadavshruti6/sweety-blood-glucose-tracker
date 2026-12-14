const { test, before } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { newDb } = require('pg-mem');
const { setPool, initDb } = require('../src/db');
const createApp = require('../src/app');

let app; let token; let otherToken;
const today = new Date().toISOString().slice(0, 10);

before(async () => {
  process.env.JWT_SECRET = 'test-secret';
  const db = newDb();
  const { Pool } = db.adapters.createPg();
  setPool(new Pool());
  await initDb();
  app = createApp();
  const a = await request(app).post('/api/auth/register').send({ name: 'Asha', email: 'asha@test.dev', password: 'secret1' });
  assert.equal(a.status, 201); token = a.body.token;
  const b = await request(app).post('/api/auth/register').send({ name: 'Bala', email: 'bala@test.dev', password: 'secret1' });
  otherToken = b.body.token;
});
const auth = (t = token) => ({ Authorization: `Bearer ${t}` });

test('login works, wrong password and duplicate email are rejected', async () => {
  const ok = await request(app).post('/api/auth/login').send({ email: 'asha@test.dev', password: 'secret1' });
  assert.equal(ok.status, 200);
  const bad = await request(app).post('/api/auth/login').send({ email: 'asha@test.dev', password: 'wrong-pass' });
  assert.equal(bad.status, 401);
  const dup = await request(app).post('/api/auth/register').send({ name: 'Asha2', email: 'asha@test.dev', password: 'secret1' });
  assert.equal(dup.status, 409);
});
test('unauthenticated requests are rejected', async () => {
  assert.equal((await request(app).get('/api/readings')).status, 401);
});
test('create, duplicate slot, validation, edit, delete a reading', async () => {
  const created = await request(app).post('/api/readings').set(auth())
    .send({ date: today, slot: 'after_lunch', value: 145 });
  assert.equal(created.status, 201);
  const id = created.body.reading.id;

  const dup = await request(app).post('/api/readings').set(auth())
    .send({ date: today, slot: 'after_lunch', value: 150 });
  assert.equal(dup.status, 409);
  assert.match(dup.body.error, /already have an After lunch reading/);

  const invalid = await request(app).post('/api/readings').set(auth())
    .send({ date: today, slot: 'morning', value: 20 });
  assert.equal(invalid.status, 400);

  const future = await request(app).post('/api/readings').set(auth())
    .send({ date: '2999-01-01', slot: 'morning', value: 110 });
  assert.equal(future.status, 400);
  assert.match(future.body.error, /future/);

  const edited = await request(app).put(`/api/readings/${id}`).set(auth())
    .send({ date: today, slot: 'after_lunch', value: 138 });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.reading.value, 138);

  // Another user cannot see or delete Asha's reading.
  const others = await request(app).get(`/api/readings?date=${today}`).set(auth(otherToken));
  assert.equal(others.body.readings.length, 0);
  assert.equal((await request(app).delete(`/api/readings/${id}`).set(auth(otherToken))).status, 404);

  assert.equal((await request(app).delete(`/api/readings/${id}`).set(auth())).status, 204);
});
test('reports summarise daily, month-to-date and previous month', async () => {
  for (const [slot, value] of [['morning', 100], ['after_breakfast', 160], ['after_dinner', 130]]) {
    const r = await request(app).post('/api/readings').set(auth()).send({ date: today, slot, value });
    assert.equal(r.status, 201);
  }
  const res = await request(app).get(`/api/reports?date=${today}`).set(auth());
  assert.equal(res.status, 200);
  const { daily, monthToDate, monthly } = res.body.reports;
  assert.equal(daily.count, 3);
  assert.equal(daily.highest, 160);
  assert.equal(daily.lowest, 100);
  assert.equal(daily.average, 130);
  assert.equal(daily.readings.length, 3);
  assert.ok(monthToDate.count >= 3);
  assert.equal(monthly.count, 0);
  assert.equal(monthly.average, null);
});
test('pagination on GET /readings', async () => {
  const res = await request(app).get('/api/readings?page=1&limit=2').set(auth());
  assert.equal(res.status, 200);
  assert.equal(res.body.readings.length, 2);
  assert.equal(res.body.total, 3);
});
