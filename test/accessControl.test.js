'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const access = require('../public/js/access-control');

test('navigation exposes only links for the active role', () => {
  assert.deepEqual(access.navigationFor('admin').map(({ key }) => key), ['admin']);
  assert.deepEqual(access.navigationFor('customer').map(({ key }) => key), ['menu', 'favorites', 'orders']);
  assert.deepEqual(access.navigationFor(null).map(({ key }) => key), ['menu']);
});

test('menu du compte distingue le tableau de bord admin du profil client', () => {
  assert.deepEqual(access.accountMenuFor('admin').map(({ label }) => label), ['Tableau de bord', 'Se déconnecter']);
  assert.deepEqual(access.accountMenuFor('customer').map(({ label }) => label), ['Mon profil', 'Mes commandes', 'Se déconnecter']);
});

test('routes protégées et redirection après connexion respectent le rôle', () => {
  for (const page of ['cart', 'checkout', 'orders', 'profile', 'favorites']) {
    assert.deepEqual(access.decisionFor(page, 'admin'), { allowed: false, redirect: '#/admin' });
    assert.deepEqual(access.decisionFor(page, 'customer'), { allowed: true });
    assert.deepEqual(access.decisionFor(page, null), { allowed: false, redirect: '#/login', remember: true });
  }
  assert.deepEqual(access.decisionFor('admin', 'admin'), { allowed: true });
  assert.deepEqual(access.decisionFor('admin', 'customer'), { allowed: false, redirect: '#/' });
  assert.equal(access.postLoginDestination('admin', '#/orders'), '#/admin');
  assert.equal(access.postLoginDestination('customer', '#/favorites'), '#/favorites');
  assert.equal(access.postLoginDestination('customer', '#/admin'), '#/');
  assert.equal(access.postLoginDestination('admin', null), '#/admin');
});
