'use strict';

// Central role policy shared by the SPA and its Node tests.
(function exposeAccessControl(root, factory) {
  const access = factory();
  if (typeof module === 'object' && module.exports) module.exports = access;
  if (root) root.MonRestoAccess = access;
})(typeof window === 'undefined' ? globalThis : window, function createAccessControl() {
  const clientPages = new Set(['cart', 'checkout', 'orders', 'profile', 'favorites']);
  const protectedPages = new Set([...clientPages, 'admin']);

  function homeFor(role) { return role === 'admin' ? '#/admin' : '#/'; }

  function decisionFor(page, role) {
    if (!role && protectedPages.has(page)) return { allowed: false, redirect: '#/login', remember: true };
    if (role === 'admin' && clientPages.has(page)) return { allowed: false, redirect: '#/admin' };
    if (role === 'customer' && page === 'admin') return { allowed: false, redirect: '#/' };
    if (role && (page === 'login' || page === 'register')) return { allowed: false, redirect: homeFor(role) };
    return { allowed: true };
  }

  function postLoginDestination(role, requested) {
    if (!requested) return homeFor(role);
    const parts = requested.split('?')[0].replace(/^#\/?/, '').split('/').filter(Boolean);
    const decision = decisionFor(parts[0] || '', role);
    return decision.allowed ? requested : homeFor(role);
  }

  function navigationFor(role) {
    if (role === 'admin') return [{ href: '#/admin', label: 'Administration', key: 'admin' }];
    if (role === 'customer') return [
      { href: '#/', label: 'La carte', key: 'menu' },
      { href: '#/favorites', label: 'Favoris', key: 'favorites' },
      { href: '#/orders', label: 'Mes commandes', key: 'orders' },
    ];
    return [{ href: '#/', label: 'La carte', key: 'menu' }];
  }

  function accountMenuFor(role) {
    if (role === 'admin') return [{ href: '#/admin', label: 'Tableau de bord' }, { action: 'logout', label: 'Se déconnecter' }];
    if (role === 'customer') return [
      { href: '#/profile', label: 'Mon profil' },
      { href: '#/orders', label: 'Mes commandes' },
      { action: 'logout', label: 'Se déconnecter' },
    ];
    return [{ href: '#/login', label: 'Connexion' }];
  }

  return { clientPages, protectedPages, homeFor, decisionFor, postLoginDestination, navigationFor, accountMenuFor };
});
