process.env.DB_FILE = ':memory:';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/index');

let server;
let base;
let clientA;
let clientB;
const PASSWORD_A = 'client-a-password';
const PASSWORD_B = 'client-b-password';

async function call(method, path, body, token) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function register(name, email, password) {
  const result = await call('POST', '/auth/register', { name, email, password });
  assert.equal(result.status, 201);
  return { id: result.body.user.id, token: result.body.token };
}

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;

  clientA = await register('Client A initial', 'profile-a@test.local', PASSWORD_A);
  clientB = await register('Client B initial', 'profile-b@test.local', PASSWORD_B);

  assert.equal((await call('PUT', '/me', {
    name: 'Client A initial', phone: '11111111', address: 'Adresse privée A',
  }, clientA.token)).status, 200);
  assert.equal((await call('PUT', '/me', {
    name: 'Client B initial', phone: '22222222', address: 'Adresse privée B',
  }, clientB.token)).status, 200);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('GET /me retourne uniquement le profil du client authentifié', async () => {
  const result = await call('GET', '/me', null, clientA.token);
  assert.equal(result.status, 200);
  assert.deepEqual({
    id: result.body.id,
    name: result.body.name,
    email: result.body.email,
    phone: result.body.phone,
    address: result.body.address,
  }, {
    id: clientA.id,
    name: 'Client A initial',
    email: 'profile-a@test.local',
    phone: '11111111',
    address: 'Adresse privée A',
  });
  assert.equal(Object.hasOwn(result.body, 'password_hash'), false);
});

test('le profil courant du client B ne révèle pas les informations privées de A', async () => {
  const result = await call('GET', '/me', null, clientB.token);
  assert.equal(result.status, 200);
  assert.equal(result.body.id, clientB.id);
  assert.equal(result.body.email, 'profile-b@test.local');
  assert.equal(result.body.phone, '22222222');
  assert.equal(result.body.address, 'Adresse privée B');
  assert.notEqual(result.body.id, clientA.id);
  assert.notEqual(result.body.email, 'profile-a@test.local');
  assert.notEqual(result.body.phone, '11111111');
  assert.notEqual(result.body.address, 'Adresse privée A');
});

test('PUT /me ne modifie que A, même si le corps désigne le compte de B', async () => {
  const update = await call('PUT', '/me', {
    id: clientB.id,
    user_id: clientB.id,
    name: 'Client A modifié',
    phone: '33333333',
    address: 'Nouvelle adresse A',
  }, clientA.token);
  assert.equal(update.status, 200);
  assert.equal(update.body.id, clientA.id);
  assert.equal(update.body.name, 'Client A modifié');

  const [profileA, profileB] = await Promise.all([
    call('GET', '/me', null, clientA.token),
    call('GET', '/me', null, clientB.token),
  ]);
  assert.equal(profileA.body.name, 'Client A modifié');
  assert.equal(profileA.body.phone, '33333333');
  assert.equal(profileA.body.address, 'Nouvelle adresse A');
  assert.deepEqual({ id: profileB.body.id, name: profileB.body.name, phone: profileB.body.phone, address: profileB.body.address }, {
    id: clientB.id,
    name: 'Client B initial',
    phone: '22222222',
    address: 'Adresse privée B',
  });
});

test('les routes de profil refusent les appels sans authentification', async () => {
  assert.equal((await call('GET', '/me')).status, 401);
  assert.equal((await call('PUT', '/me', {
    name: 'Intrus', phone: '99999999', address: 'Adresse non autorisée',
  })).status, 401);
  assert.equal((await call('PUT', '/me/password', {
    current: PASSWORD_A, next: 'password-without-auth',
  })).status, 401);
});

test('PUT /me/password utilise le compte du jeton, sans agir sur le compte désigné dans le corps', async () => {
  const update = await call('PUT', '/me/password', {
    user_id: clientB.id,
    current: PASSWORD_A,
    next: 'client-a-new-password',
  }, clientA.token);
  assert.equal(update.status, 204);

  assert.equal((await call('POST', '/auth/login', {
    email: 'profile-a@test.local', password: PASSWORD_A,
  })).status, 401);
  assert.equal((await call('POST', '/auth/login', {
    email: 'profile-a@test.local', password: 'client-a-new-password',
  })).status, 200);
  assert.equal((await call('POST', '/auth/login', {
    email: 'profile-b@test.local', password: PASSWORD_B,
  })).status, 200);
  assert.equal((await call('POST', '/auth/login', {
    email: 'profile-b@test.local', password: 'client-a-new-password',
  })).status, 401);
});
