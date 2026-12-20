import assert from 'node:assert/strict';
import test from 'node:test';

const BASE_URL = process.env.API_URL || 'http://localhost:4000';
const runId = Date.now();

const userA = {
  name: 'Alice',
  email: `alice.${runId}@example.com`,
  password: 'secret-password-A',
};

const userB = {
  name: 'Bob',
  email: `bob.${runId}@example.com`,
  password: 'secret-password-B',
};

let tokenA = '';
let tokenB = '';
let userAId = 0;
let userBId = 0;
let taskAId = 0;

async function jsonFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}

test('GET /health returns 200 ok', async () => {
  const { status, data } = await jsonFetch('/health');
  assert.equal(status, 200);
  assert.equal(data.ok, true);
});

test('POST /auth/register validates input (400), registers A & B (201), rejects duplicate (409)', async () => {
  const invalid = await jsonFetch('/auth/register', {
    method: 'POST',
    body: { email: 'not-an-email', name: '', password: '123' },
  });
  assert.equal(invalid.status, 400);

  const regA = await jsonFetch('/auth/register', {
    method: 'POST',
    body: userA,
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.data.email, userA.email);
  assert.equal('passwordHash' in regA.data, false);
  userAId = regA.data.id;

  const regB = await jsonFetch('/auth/register', {
    method: 'POST',
    body: userB,
  });
  assert.equal(regB.status, 201);
  assert.equal('passwordHash' in regB.data, false);
  userBId = regB.data.id;

  const dup = await jsonFetch('/auth/register', {
    method: 'POST',
    body: userA,
  });
  assert.equal(dup.status, 409);
});

test('POST /auth/login returns identical 401 for wrong password and unknown email, and 200 token for valid login', async () => {
  const wrongPass = await jsonFetch('/auth/login', {
    method: 'POST',
    body: { email: userA.email, password: 'wrong-password' },
  });
  assert.equal(wrongPass.status, 401);

  const unknownEmail = await jsonFetch('/auth/login', {
    method: 'POST',
    body: { email: `nobody.${runId}@example.com`, password: 'wrong-password' },
  });
  assert.equal(unknownEmail.status, 401);
  assert.deepEqual(wrongPass.data, unknownEmail.data);

  const loginA = await jsonFetch('/auth/login', {
    method: 'POST',
    body: { email: userA.email, password: userA.password },
  });
  assert.equal(loginA.status, 200);
  assert.equal(typeof loginA.data.token, 'string');
  tokenA = loginA.data.token;

  const loginB = await jsonFetch('/auth/login', {
    method: 'POST',
    body: { email: userB.email, password: userB.password },
  });
  assert.equal(loginB.status, 200);
  tokenB = loginB.data.token;
});

test('GET /users/me requires valid Bearer token and never leaks passwordHash', async () => {
  const noToken = await jsonFetch('/users/me');
  assert.equal(noToken.status, 401);

  const badToken = await jsonFetch('/users/me', {
    headers: { Authorization: 'Bearer not-a-valid-jwt' },
  });
  assert.equal(badToken.status, 401);

  const meA = await jsonFetch('/users/me', {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(meA.status, 200);
  assert.equal(meA.data.id, userAId);
  assert.equal('passwordHash' in meA.data, false);
});

test('Tasks are isolated per owner and ignore client-supplied userId', async () => {
  const noAuth = await jsonFetch('/tasks');
  assert.equal(noAuth.status, 401);

  // Even if client sends userId: userBId, server must assign userAId from tokenA
  const createdA = await jsonFetch('/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { title: 'Alice secret task', userId: userBId },
  });
  assert.equal(createdA.status, 201);
  assert.equal(createdA.data.userId, userAId);
  taskAId = createdA.data.id;

  const createdB = await jsonFetch('/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenB}` },
    body: { title: 'Bob task' },
  });
  assert.equal(createdB.status, 201);
  assert.equal(createdB.data.userId, userBId);

  const listA = await jsonFetch('/tasks', {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(listA.status, 200);
  assert.equal(listA.data.length, 1);
  assert.equal(listA.data[0].id, taskAId);

  const listB = await jsonFetch('/tasks', {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(listB.status, 200);
  assert.equal(listB.data.length, 1);
  assert.equal(listB.data[0].userId, userBId);

  // User B trying to read, update, or delete User A's task must receive 404
  const getOther = await jsonFetch(`/tasks/${taskAId}`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(getOther.status, 404);

  const patchOther = await jsonFetch(`/tasks/${taskAId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenB}` },
    body: { done: true },
  });
  assert.equal(patchOther.status, 404);

  const deleteOther = await jsonFetch(`/tasks/${taskAId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(deleteOther.status, 404);
});
