'use strict';
/* mon-resto — application monopage (vanilla JS, sans dépendance). */

// ======================= Utilitaires =======================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
};

const state = {
  config: { currency: 'TND' }, token: store.get('mr_token'), user: null, cart: null,
  categories: [], items: [], menus: [], favorites: new Set(),
  orderType: store.get('mr_type') === 'delivery' ? 'delivery' : 'pickup',
  filter: { cat: '', q: '', veg: false }, ordersFilter: 'all', timer: null, next: null,
  aiAnalysis: null, aiRiskFilter: 'all', aiSort: 'risk_desc',
};
const accessPolicy = window.MonRestoAccess;

const money = (c) => `${(c / 100).toFixed(2).replace('.', ',')} ${state.config.currency}`;
const toDate = (s) => {
  const value = String(s);
  return new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value.replace(' ', 'T') + 'Z');
};
const fmtDate = (s) => toDate(s).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const fmtHistoryDate = (s) => toDate(s).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'medium' });
const toCents = (v) => Math.round(parseFloat(String(v).replace(',', '.')) * 100);

const STATUS = { pending: 'En attente', confirmed: 'Confirmée', preparing: 'En préparation', ready: 'Prête', out_for_delivery: 'En livraison', delivered: 'Terminée', cancelled: 'Annulée' };
const PAY = { paid: 'Payée', pending: 'À régler à la réception', refunded: 'Remboursée', cancelled: 'Annulée' };
const NEXT = { pending: ['confirmed', 'cancelled'], confirmed: ['preparing', 'cancelled'], preparing: ['ready'], ready: ['out_for_delivery', 'delivered'], out_for_delivery: ['delivered'] };
const NEXT_LABEL = { confirmed: 'Confirmer', preparing: 'Préparer', ready: 'Prête', out_for_delivery: 'En livraison', delivered: 'Terminer', cancelled: 'Refuser' };

async function api(method, url, body) {
  const res = await fetch('/api' + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && state.token) { setSession(null, null); go('#/login'); }
    throw new Error(data?.error || 'Une erreur est survenue. Réessayez.');
  }
  return data;
}
const adminAiLoader = window.AdminAiDashboard.createLoader(api);

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 3600);
}
const fail = (e) => toast(e.message, 'error');
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

function setSession(token, user) {
  state.token = token; state.user = user; store.set('mr_token', token);
  if (!token) { state.cart = null; state.favorites = new Set(); }
  renderChrome();
}

// ======================= Enveloppe (menu, compte, panier) =======================
function renderChrome() {
  const u = state.user;
  const cur = location.hash.split('?')[0] || '#/';
  const icon = (name) => ({
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.5-8.8 10.2-8.8 10.2S3.2 14.3 3.2 8.8A4.3 4.3 0 0 1 12 6a4.3 4.3 0 0 1 8.8 2.8Z"/></svg>',
    orders: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l3 3v13H4V4h3Zm1 0v4h8V4M8 12h8M8 16h5"/></svg>',
  })[name] || '';
  const links = accessPolicy.navigationFor(u?.role);
  const keyIcon = { menu: 'menu', favorites: 'heart', orders: 'orders', admin: 'menu' };
  $('#nav').innerHTML = links.map(({ href, label, key }) =>
    `<a href="${href}" ${cur === href || (href !== '#/' && cur.startsWith(href)) ? 'aria-current="page"' : ''}>${icon(keyIcon[key] || 'menu')}<span>${label}</span></a>`
  ).join('');
  const accountItems = accessPolicy.accountMenuFor(u?.role).map((entry) =>
    entry.action ? `<button type="button" data-act="${entry.action}">${esc(entry.label)}</button>` : `<a href="${entry.href}">${esc(entry.label)}</a>`
  ).join('');
  $('#account').innerHTML = u
    ? `<details class="account-menu"><summary class="user-chip"><span class="account-avatar" aria-hidden="true">${esc(u.name.trim().charAt(0).toUpperCase())}</span><span class="account-name">${esc(u.name.split(' ')[0])}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary><div class="account-popover">${accountItems}</div></details>`
    : `<a class="user-chip guest-chip" href="#/login"><span class="account-avatar" aria-hidden="true">M</span><span class="account-name">Connexion</span></a>`;
  const cartLink = $('#cart-navigation');
  if (cartLink) { cartLink.hidden = u?.role !== 'customer'; cartLink.style.display = cartLink.hidden ? 'none' : ''; }
  const n = state.cart?.count || 0;
  const b = $('#cart-count'); b.textContent = n; b.hidden = !n || u?.role !== 'customer';
  const theme = document.documentElement.dataset.theme || 'light';
  const themeButton = $('.theme-toggle');
  themeButton?.setAttribute('aria-label', theme === 'dark' ? 'Activer le thème clair' : 'Activer le thème sombre');
  const themeIcon = $('#theme-icon');
  if (themeIcon) themeIcon.innerHTML = theme === 'dark' ? '&#9788;' : '&#9790;';
}
function view(html, title) {
  $('#view').innerHTML = html;
  document.title = (title ? title + ' — ' : '') + 'mon-resto';
}
const loading = () => view('<p class="muted" role="status">Chargement…</p>');

// ======================= Éléments communs =======================
const tileClass = (id) => 't' + (Number(id) % 6);

const PHOTO_OVERRIDES = {
  'soupe de légumes': 'https://images.unsplash.com/photo-1578859318509-62790b079366?auto=format&fit=crop&w=720&q=78',
  "couscous à l'agneau": 'https://images.unsplash.com/photo-1739217744880-472f59559cc5?auto=format&fit=crop&w=720&q=78',
  'eau minérale 50 cl': 'https://images.unsplash.com/photo-1700506844206-ec2f9e2a65cd?auto=format&fit=crop&w=720&q=78',
};
const photo = (x, options = {}) => {
  const key = String(x.name || '').trim().toLocaleLowerCase('fr-FR');
  const src = PHOTO_OVERRIDES[key] || x.image;
  return src ? `<img src="${esc(src)}" alt="${esc(options.alt || x.name)}" loading="${options.eager ? 'eager' : 'lazy'}" decoding="async"${options.eager ? ' fetchpriority="high"' : ''}>` : '';
};
document.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement) {
    event.target.hidden = true;
    event.target.closest('.tile, .menu-img, .cat-tile, .admin-entity-media')?.classList.add('image-fallback');
  }
}, true);

function dishCard(i) {
  const fav = state.favorites.has(i.id);
  return `<article class="dish ${i.available ? '' : 'soldout'}">
    <div class="tile ${tileClass(i.category_id)}"><span class="dish-placeholder" aria-hidden="true">${esc(i.emoji || '🍽️')}</span>${photo(i)}
      <span class="dish-category">${esc(i.category_name || 'Cuisine maison')}</span>
      ${state.user?.role === 'customer' ? `<button class="fav" data-act="fav" data-id="${i.id}" aria-pressed="${fav}" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${esc(i.name)}">${fav ? '♥' : '♡'}</button>` : ''}</div>
    <div class="body">
      <div class="dish-title-row"><h3>${esc(i.name)}</h3><span class="price">${money(i.price)}</span></div>
      <div class="dish-badges">${i.available ? '<span class="badge availability">Disponible</span>' : `<span class="badge out-stock">${i.stock_status === 'out' ? 'Épuisé' : 'Indisponible'}</span>`}
        ${i.stock_status === 'low' ? '<span class="badge low-stock">Stock faible</span>' : ''}
        ${i.vegetarian ? '<span class="badge">Végétarien</span>' : ''}${i.spicy ? '<span class="badge warn">Épicé</span>' : ''}</div>
      <p class="desc">${esc(i.description || '')}</p>
      <div class="foot">
        ${i.available ? `<button class="btn small dish-add-btn" data-act="add" data-item="${i.id}"><svg class="btn-cart-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.4L22 8H7"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span>Ajouter</span></button>` : `<button class="btn small unavailable-action" disabled aria-label="${i.stock_status === 'out' ? 'Rupture de stock' : 'Article indisponible'}">${i.stock_status === 'out' ? 'Épuisé' : 'Indisponible'}</button>`}</div>
    </div></article>`;
}

function receiptLines(t, { promo, orderType } = {}) {
  return `<div class="line"><span>Sous-total</span><span>${money(t.subtotal)}</span></div>
    ${t.discount ? `<div class="line discount"><span>Remise${promo ? ' (' + esc(promo) + ')' : ''}</span><span>− ${money(t.discount)}</span></div>` : ''}
    ${orderType === 'delivery' || t.delivery_fee ? `<div class="line"><span>Livraison</span><span>${t.delivery_fee ? money(t.delivery_fee) : 'Offerte'}</span></div>` : ''}
    <hr><div class="line total"><span>TOTAL</span><span>${money(t.total)}</span></div>
    <div class="line info"><span>dont TVA (${Math.round((state.config.tax_rate || 0) * 100)} %)</span><span>${money(t.tax)}</span></div>`;
}

function catalogAsset(line) {
  if (line.item_id != null) return state.items.find((item) => item.id === line.item_id) || null;
  if (line.menu_id != null) return state.menus.find((menu) => menu.id === line.menu_id) || null;
  return null;
}

function cartThumb(line) {
  const asset = catalogAsset(line);
  return `<div class="cart-thumb ${tileClass(line.item_id || line.menu_id)}">${asset ? photo(asset) : ''}<span aria-hidden="true">${esc(line.emoji || '🍽️')}</span></div>`;
}

// ======================= Authentification =======================
const CHEF_LOGO_SVG = `<svg class="login-chef-svg" viewBox="0 0 48 48" aria-hidden="true"><path d="M10 23c-4-1-6-4-6-8 0-5 4-9 9-9 2 0 4 1 6 2 2-4 6-6 10-6 6 0 11 5 11 11 4 1 6 4 6 8 0 5-4 9-9 9H11c-5 0-9-3-9-7Z"/><path d="M11 29v12c0 3 5 5 13 5s13-2 13-5V29M14 34h6m8 0h6m-14 6h8"/></svg>`;

function viewLogin() {
  view(`<section class="login-page" aria-label="Connexion Mon-Resto">
    <div class="login-hero">
      <img class="login-hero-bg" src="/images/login-restaurant.jpg" alt="" aria-hidden="true" loading="eager" decoding="async" fetchpriority="high">
      <div class="login-hero-overlay" aria-hidden="true"></div>
      <svg class="login-hero-curve" viewBox="0 0 180 900" preserveAspectRatio="none" aria-hidden="true">
        <path class="curve-soft" d="M132,0 C176,220 178,660 36,900 L180,900 L180,0 Z"/>
        <path class="curve-main" d="M152,0 C190,230 186,675 68,900 L180,900 L180,0 Z"/>
      </svg>
      <svg class="login-hero-flourish" viewBox="0 0 260 120" aria-hidden="true">
        <path d="M10,115 C75,85 155,40 250,12"/>
      </svg>
      <div class="login-hero-inner">
        <div class="login-hero-brand">
          ${CHEF_LOGO_SVG}
          <strong>Mon-Resto</strong>
          <span>Cuisine Maison</span>
        </div>
        <div class="login-hero-copy">
          <h2>Bienvenue sur<br><span>Mon-Resto !</span></h2>
          <p>Commandez vos plats préférés, suivez vos commandes et profitez d’une expérience culinaire unique.</p>
          <ul class="login-benefits" aria-label="Avantages Mon-Resto">
            <li>
              <span class="benefit-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 17h16M5 17a7 7 0 0 1 14 0M12 7V5m-2 0h4M3 20h18"/></svg></span>
              <span>Plats variés</span>
            </li>
            <li>
              <span class="benefit-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/><path d="M9 17.5h5.5l2-5.5H13l-1-3H8v4.5M14.5 9h3.5l1.5 3M5 11h5v3H5z"/></svg></span>
              <span>Livraison rapide</span>
            </li>
            <li>
              <span class="benefit-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9L6.6 20l1-6-4.3-4.2 6-.9L12 3.5Z"/></svg></span>
              <span>Fidélité &amp; avantages</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div class="login-panel">
      <div class="login-deco-top" aria-hidden="true"></div>
      <div class="login-deco-bottom" aria-hidden="true"></div>
      <svg class="login-deco-cloche" viewBox="0 0 140 140" aria-hidden="true">
        <path d="M48 34c-3-8 4-13 1-20M68 30c-3-8 4-13 1-20M88 36c-3-8 4-13 1-20"/>
        <path d="M20 98a50 50 0 0 1 100 0"/>
        <path d="M64 48a6 6 0 0 1 12 0"/>
        <path d="M12 104h116M18 112c22 10 82 10 104 0"/>
      </svg>

      <div class="login-card">
        <header class="login-card-brand">
          ${CHEF_LOGO_SVG}
          <span class="login-card-brand-text">
            <strong>Mon-Resto</strong>
            <small>Cuisine Maison</small>
          </span>
        </header>

        <div class="login-card-head">
          <h1>Bon retour ! <span class="login-wave" aria-hidden="true">👋</span></h1>
          <p>Connectez-vous à votre compte pour commander et suivre vos commandes.</p>
        </div>

        <div id="form-error" aria-live="polite"></div>

        <form data-form="login" class="login-form" novalidate>
          <div class="login-field">
            <label for="email" class="login-label">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>
              <span>Email</span>
            </label>
            <div class="login-input-wrap">
              <span class="login-input-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg></span>
              <input id="email" name="email" type="email" autocomplete="email" placeholder="client@mon-resto.local" required>
            </div>
          </div>

          <div class="login-field">
            <label for="password" class="login-label">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
              <span>Mot de passe</span>
            </label>
            <div class="login-input-wrap">
              <input id="password" name="password" type="password" autocomplete="current-password" placeholder="••••••••••••" required>
              <span class="login-pw-toggle" role="button" tabindex="0" data-act="toggle-password" aria-label="Afficher la saisie" aria-pressed="false" title="Afficher / masquer">
                <svg class="icon-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg class="icon-eye-off" viewBox="0 0 24 24" aria-hidden="true" hidden><path d="M3 3l18 18M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5M9.9 5.3A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17 17 0 0 1-3.2 4M6.6 6.6C4 8.3 2 12 2 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.2-.9"/></svg>
              </span>
            </div>
          </div>

          <div class="login-forgot-row">
            <a href="#/login" class="login-forgot" data-act="forgot-password">Mot de passe oublié ?</a>
          </div>

          <button type="submit" class="login-submit" id="login-submit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/></svg>
            <span class="login-submit-label">Se connecter</span>
          </button>
        </form>

        <div class="login-divider" aria-hidden="true"><span>ou</span></div>

        <div class="login-oauth-row">
          <button type="button" class="login-oauth-btn" data-act="oauth-info" data-provider="Google">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4A9.6 9.6 0 0 0 2.4 12a9.6 9.6 0 0 0 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z"/><path fill="#34A853" d="M3.5 7.4l3.2 2.3A6 6 0 0 1 12 6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4c-3.7 0-7 2.1-8.5 5Z"/><path fill="#FBBC05" d="M12 21.6c2.5 0 4.7-.8 6.2-2.3l-2.9-2.4c-.8.6-1.9 1-3.3 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.4c1.6 3.2 4.9 5.4 8.8 5.4Z"/><path fill="#4285F4" d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1 2.4-2.2 3.1l2.9 2.4c1.7-1.6 3-4.1 3-7.8Z"/></svg>
            <span>Google</span>
          </button>
          <button type="button" class="login-oauth-btn" data-act="oauth-info" data-provider="Apple">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.7 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.5-.4 6.3 1 8.4.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.7.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4 0-.1-2.2-.9-2.2-3.4Zm-2.1-6.3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2Z"/></svg>
            <span>Apple</span>
          </button>
        </div>

        <p class="login-register-prompt">
          Pas encore de compte ? <a href="#/register" class="login-register-link">Créez-en un <span aria-hidden="true">→</span></a>
        </p>
      </div>
    </div>
  </section>`, 'Connexion');
}

function viewRegister() {
  view(`<section class="reg-page" aria-label="Inscription Mon-Resto">
    <div class="reg-hero">
      <div class="reg-hero-overlay" aria-hidden="true"></div>
      <svg class="reg-hero-curve" viewBox="0 0 180 900" preserveAspectRatio="none" aria-hidden="true">
        <path class="curve-soft" d="M128,0 C176,225 178,665 34,900 L180,900 L180,0 Z"/>
        <path class="curve-main" d="M150,0 C190,235 186,675 66,900 L180,900 L180,0 Z"/>
      </svg>
      <svg class="reg-hero-flourish" viewBox="0 0 260 120" aria-hidden="true">
        <path d="M10,115 C78,84 156,38 250,10"/>
      </svg>
      <div class="reg-hero-inner">
        <div class="reg-hero-brand">
          ${CHEF_LOGO_SVG}
          <strong>Mon-Resto</strong>
          <span>Cuisine Maison</span>
        </div>
        <div class="reg-hero-copy">
          <h2>Rejoignez<br><span>Mon-Resto !</span></h2>
          <p>Créez votre compte et profitez d’une expérience culinaire simple, rapide et savoureuse.</p>
          <ul class="reg-benefits" aria-label="Avantages Mon-Resto">
            <li>
              <span class="reg-benefit-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 17h16M5 17a7 7 0 0 1 14 0M12 7V5m-2 0h4M3 20h18"/></svg></span>
              <span>Commandez en ligne</span>
            </li>
            <li>
              <span class="reg-benefit-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/><path d="M9 17.5h5.5l2-5.5H13l-1-3H8v4.5M14.5 9h3.5l1.5 3M5 11h5v3H5z"/></svg></span>
              <span>Suivez vos commandes</span>
            </li>
            <li>
              <span class="reg-benefit-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9L6.6 20l1-6-4.3-4.2 6-.9L12 3.5Z"/></svg></span>
              <span>Profitez d’avantages</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div class="reg-panel">
      <div class="reg-deco-top" aria-hidden="true"></div>
      <div class="reg-deco-bottom" aria-hidden="true"></div>
      <svg class="reg-deco-cutlery" viewBox="0 0 140 140" aria-hidden="true">
        <path d="M42 24v32c0 8-5 13-11 14v46M31 24v28m22-28v28"/>
        <path d="M96 24c10 0 16 10 16 24 0 11-5 20-12 22v46"/>
        <path d="M18 112c24-12 46-2 68-14"/>
      </svg>

      <div class="reg-card">
        <header class="reg-card-brand">
          ${CHEF_LOGO_SVG}
          <span class="reg-card-brand-text">
            <strong>Mon-Resto</strong>
            <small>Cuisine Maison</small>
          </span>
        </header>

        <div class="reg-card-head">
          <div class="reg-title-row">
            <span class="reg-badge-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.5"/><path d="M4 19a6 6 0 0 1 12 0M19 8v6m-3-3h6"/></svg>
            </span>
            <h1>Créer un compte</h1>
          </div>
          <p>Rejoignez-nous en quelques secondes.</p>
        </div>

        <div id="form-error" aria-live="polite"></div>

        <form data-form="register" class="reg-form" novalidate>
          <div class="reg-field">
            <label for="name" class="reg-label">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>
              <span>Nom complet</span>
            </label>
            <div class="reg-input-wrap">
              <input id="name" name="name" autocomplete="name" placeholder="Ex. : Amine Ben Ali" required>
            </div>
          </div>

          <div class="reg-field">
            <label for="email" class="reg-label">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>
              <span>Email</span>
            </label>
            <div class="reg-input-wrap">
              <input id="email" name="email" type="email" autocomplete="email" placeholder="client@mon-resto.local" required>
            </div>
          </div>

          <div class="reg-field">
            <label for="password" class="reg-label">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
              <span>Mot de passe</span>
            </label>
            <div class="reg-input-wrap">
              <input id="password" name="password" type="password" autocomplete="new-password" placeholder="••••••••" required>
              <span class="reg-pw-toggle" role="button" tabindex="0" data-act="toggle-password" aria-label="Afficher la saisie" aria-pressed="false" title="Afficher / masquer">
                <svg class="icon-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg class="icon-eye-off" viewBox="0 0 24 24" aria-hidden="true" hidden><path d="M3 3l18 18M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5M9.9 5.3A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17 17 0 0 1-3.2 4M6.6 6.6C4 8.3 2 12 2 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.2-.9"/></svg>
              </span>
            </div>
            <div class="reg-hint">8 caractères minimum.</div>
          </div>

          <button type="submit" class="reg-submit" id="reg-submit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="3.5"/><path d="M4 19a6 6 0 0 1 12 0M19 8v6m-3-3h6"/></svg>
            <span class="reg-submit-label">Créer mon compte</span>
          </button>
        </form>

        <p class="reg-login-prompt">
          Déjà inscrit ? <a href="#/login" class="reg-login-link">Connectez-vous <span aria-hidden="true">→</span></a>
        </p>
      </div>
    </div>
  </section>`, 'Inscription');
}

function viewAuth(mode) {
  if (mode === 'login') return viewLogin();
  return viewRegister();
}

async function afterLogin(data) {
  setSession(data.token, data.user);
  if (data.user.role === 'customer') await Promise.all([refreshCart(), loadFavorites()]);
  toast(`Bonjour ${data.user.name.split(' ')[0]} !`);
  const destination = accessPolicy.postLoginDestination(data.user.role, state.next);
  state.next = null;
  go(destination);
}

async function refreshCart() {
  if (!state.token) return;
  if (state.user?.role !== 'customer') return;
  try { state.cart = await api('GET', '/cart?type=' + state.orderType); renderChrome(); } catch { /* ignoré */ }
}
async function loadFavorites() {
  if (!state.token || state.user?.role !== 'customer') return;
  try { state.favorites = new Set((await api('GET', '/favorites')).map((f) => f.id)); } catch { /* ignoré */ }
}

// ======================= La carte =======================
async function viewMenu() {
  loading();
  const [items, menus, reviews] = await Promise.all([api('GET', '/items'), api('GET', '/menus'), api('GET', '/reviews/summary')]);
  state.items = items; state.menus = menus;
  const cats = state.categories;
  view(`<section class="carte-hero">
      <div class="carte-hero-bg" aria-hidden="true"><img src="/images/hero-carte-burger.jpg" alt="" fetchpriority="high" decoding="async"></div>
      <div class="carte-hero-inner">
        <div class="carte-hero-copy">
          <span class="carte-hero-eyebrow">CUISINE MAISON &amp; SAVEURS AUTHENTIQUES</span>
          <h1>Savourez le meilleur,<br>livré <span class="carte-hero-gold">chez vous.</span></h1>
          <p class="carte-hero-desc">Des produits frais, des recettes généreuses. Composez votre commande en quelques clics et payez en ligne ou à la réception.</p>
          ${reviews.count ? `<div class="carte-hero-rating" aria-label="Note moyenne ${reviews.average} sur 5"><span class="carte-hero-stars" aria-hidden="true">★</span><strong>${reviews.average} / 5</strong><span class="carte-hero-reviews">(${reviews.count} avis)</span></div>` : ''}
        </div>
        <aside class="carte-hero-perks" aria-label="Nos engagements">
          <div class="carte-perk"><span class="carte-perk-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg></span><span>Produits frais</span></div>
          <div class="carte-perk"><span class="carte-perk-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"/><path d="M6 17h12"/></svg></span><span>Fait maison</span></div>
          <div class="carte-perk"><span class="carte-perk-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/></svg></span><span>Livraison rapide</span></div>
          <div class="carte-perk"><span class="carte-perk-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg></span><span>Paiement sécurisé</span></div>
        </aside>
      </div>
    </section>

    <section class="home-section catalog-section" id="carte">
      <div class="catalog-heading">
        <div>
          <span class="section-kicker">FAIT MAISON, TOUJOURS GÉNÉREUX</span>
          <h2 class="section-title">La carte</h2>
          <p class="section-intro">Des classiques bien faits et des envies du jour, préparés à la commande.</p>
        </div>
      </div>

      <div class="carte-controls">
        <label class="carte-search-box">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="q" placeholder="Rechercher un plat, une pizza..." aria-label="Rechercher un plat" value="${esc(state.filter.q)}">
        </label>
        <div class="carte-controls-right">
          <label class="carte-veg-toggle" for="veg">
            <input type="checkbox" id="veg" ${state.filter.veg ? 'checked' : ''}>
            <span class="carte-veg-track" aria-hidden="true"></span>
            <span class="carte-veg-label">Végétarien</span>
          </label>
          <label class="catalog-sort-label" for="catalog-sort">
            <span>Trier par</span>
            <select id="catalog-sort">
              <option value="popular">Popularité</option>
              <option value="name">Nom</option>
              <option value="price-asc">Prix croissant</option>
              <option value="price-desc">Prix décroissant</option>
            </select>
          </label>
        </div>
      </div>

      <div class="chips" role="group" aria-label="Catégories">
        <button class="chip" data-act="cat" data-id="" aria-pressed="${!state.filter.cat}"><span class="chip-ic" aria-hidden="true">🍽️</span><span>Tout</span></button>
        ${cats.map((c) => `<button class="chip" data-act="cat" data-id="${c.id}" aria-pressed="${String(state.filter.cat) === String(c.id)}"><span class="chip-ic" aria-hidden="true">${esc(c.emoji || '🍴')}</span><span>${esc(c.name)}</span></button>`).join('')}
      </div>

      <div class="grid" id="grid"></div>
    </section>

    ${menus.length ? `<section class="home-section" id="specialites"><div class="section-heading"><div><span class="section-kicker">À partager ou à garder pour soi</span><h2 class="section-title">Nos spécialités</h2></div><span class="section-count">${menus.length} menus maison</span></div><div class="grid menu-grid" id="menus">${menus.map((m) => `
      <article class="menu-card ${m.available ? '' : 'menu-unavailable'}">${m.image ? `<div class="menu-img">${photo(m)}</div>` : ''}<div class="row between"><h3 style="margin:0">${esc(m.emoji || '')} ${esc(m.name)}</h3><span class="price">${money(m.price)}</span></div>
        ${m.stock_status === 'low' ? '<span class="badge low-stock">Stock faible sur un composant</span>' : ''}
      ${!m.available ? `<span class="badge out-stock">${!m.active ? 'Menu désactivé' : m.stock_shortages.some((x) => x.reason === 'missing_components') ? 'Menu indisponible : composition incomplète' : 'Composant indisponible ou épuisé'}</span>` : ''}
        <p style="margin:0;font-size:.92rem">${esc(m.description || '')}</p>
        <ul>${m.items.map((x) => `<li>${x.qty > 1 ? x.qty + ' × ' : ''}${esc(x.name)}</li>`).join('')}</ul>
        <button class="btn small" data-act="add" data-menu="${m.id}" ${m.available ? '' : 'disabled'} style="align-self:flex-start">Ajouter le menu</button></article>`).join('')}</div></section>` : ''}`, 'La carte');
  renderGrid();
}

function renderGrid() {
  const { cat, q, veg } = state.filter;
  const needle = q.trim().toLowerCase();
  const list = state.items.filter((i) => (!cat || String(i.category_id) === String(cat)) && (!veg || i.vegetarian)
    && (!needle || (i.name + ' ' + (i.description || '') + ' ' + i.category_name).toLowerCase().includes(needle)));
  const sort = $('#catalog-sort')?.value || 'popular';
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  const grid = $('#grid'); if (!grid) return;
  grid.innerHTML = list.length ? list.map(dishCard).join('')
    : '<div class="empty" style="grid-column:1/-1"><div class="big">🔍</div><p>Aucun plat ne correspond. Essayez un autre mot ou une autre catégorie.</p></div>';
  $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.id) === String(cat)));
}

// ======================= Panier =======================
async function viewCart() {
  loading();
  state.cart = await api('GET', '/cart?type=' + state.orderType); renderChrome();
  const c = state.cart;
  if (!c.lines.length) {
    return view(`<div class="empty"><div class="big">🧾</div><h2>Votre panier est vide</h2><p>Ajoutez des plats depuis la carte.</p><a class="btn" href="#/">Voir la carte</a></div>`, 'Panier');
  }
  if (!state.items.length || !state.menus.length) {
    const [items, menus] = await Promise.all([state.items.length ? Promise.resolve(state.items) : api('GET', '/items'), state.menus.length ? Promise.resolve(state.menus) : api('GET', '/menus')]);
    state.items = items; state.menus = menus;
  }
  const blocked = c.lines.some((l) => !l.available) || !c.stock_sufficient;
  view(`<div class="page-head"><div><span class="section-kicker">Votre sélection</span><h1>Votre panier</h1><p class="section-intro">${c.count} article${c.count > 1 ? 's' : ''} prêt${c.count > 1 ? 's' : ''} à être savouré${c.count > 1 ? 's' : ''}.</p></div><button class="btn danger small" data-act="clear-cart">Vider le panier</button></div>
    <div class="two-col"><section class="card" aria-label="Articles du panier">
      ${c.lines.map((l) => `<div class="cart-line">
        ${cartThumb(l)}
        <div><strong>${esc(l.name)}</strong>${l.menu_id ? ' <span class="badge accent">Menu</span>' : ''}
          ${l.available ? '' : '<div class="error-box" style="margin:6px 0 0;padding:4px 10px">Plus disponible</div>'}
          <div class="muted small">${money(l.unit_price)} l'unité</div></div>
        <div class="right"><div class="qty" role="group" aria-label="Quantité de ${esc(l.name)}">
          <button data-act="qty" data-id="${l.id}" data-qty="${l.qty - 1}" aria-label="Diminuer">−</button><span>${l.qty}</span>
          <button data-act="qty" data-id="${l.id}" data-qty="${l.qty + 1}" aria-label="Augmenter" ${l.qty >= 50 ? 'disabled' : ''}>+</button></div>
          <div class="price" style="margin-top:6px">${money(l.line_total)}</div></div></div>`).join('')}</section>
      <aside class="sticky"><div class="receipt"><h2>Ticket de commande</h2><div class="sub">mon-resto</div>
        <div class="segmented" role="radiogroup" aria-label="Mode de réception">
          <label><input type="radio" name="otype" value="pickup" data-act="otype" ${state.orderType === 'pickup' ? 'checked' : ''}> À emporter</label>
          <label><input type="radio" name="otype" value="delivery" data-act="otype" ${state.orderType === 'delivery' ? 'checked' : ''}> Livraison</label></div>
      ${!c.stock_sufficient ? `<div class="error-box">${c.stock_insufficiencies.map((x) => x.reason === 'missing_components'
        ? `${esc(x.name)} : composition incomplète, menu indisponible.`
        : `${esc(x.name)} (disponible ${x.available}, demandé ${x.needed})`).join(', ')}</div>` : ''}
        ${c.lines.map((l) => `<div class="line"><span>${l.qty} × ${esc(l.name)}</span><span>${money(l.line_total)}</span></div>`).join('')}<hr>
        ${receiptLines(c.totals, { promo: c.promo_code, orderType: state.orderType })}
        ${state.orderType === 'delivery' && c.totals.delivery_fee ? `<div class="line info"><span>Livraison offerte dès ${money(state.config.free_delivery_from)}</span></div>` : ''}
        <hr>
        ${c.promo_code
          ? `<div class="row between"><span>Code <b>${esc(c.promo_code)}</b> appliqué</span><button class="btn secondary small" data-act="promo-off">Retirer</button></div>`
          : `<form data-form="promo" class="row" style="flex-wrap:nowrap"><input name="code" placeholder="Code promo" aria-label="Code promo" autocomplete="off" style="font-family:inherit"><button class="btn secondary small">Appliquer</button></form>`}
        ${c.promo_error ? `<p class="small" style="color:var(--danger);margin:6px 0 0">${esc(c.promo_error)}</p>` : ''}
        <div style="margin-top:16px"><a class="btn block ${blocked ? '' : ''}" href="#/checkout" ${blocked ? 'aria-disabled="true" style="pointer-events:none;opacity:.5"' : ''}>Passer à la caisse</a></div></div></aside></div>`, 'Panier');
}

// ======================= Caisse =======================
async function viewCheckout() {
  loading();
  const [cart, me] = await Promise.all([api('GET', '/cart?type=' + state.orderType), api('GET', '/me')]);
  state.cart = cart; renderChrome();
  if (!cart.lines.length) return go('#/cart');
  if (!state.items.length || !state.menus.length) {
    const [items, menus] = await Promise.all([state.items.length ? Promise.resolve(state.items) : api('GET', '/items'), state.menus.length ? Promise.resolve(state.menus) : api('GET', '/menus')]);
    state.items = items; state.menus = menus;
  }
  view(`<div class="page-head"><h1>Passer la commande</h1></div>
    <form data-form="checkout" novalidate><div class="two-col"><div class="stack">
      <div id="form-error"></div>
      <section class="card"><h2>Réception</h2>
        <div class="segmented" role="radiogroup" aria-label="Mode de réception">
          <label><input type="radio" name="order_type" value="pickup" ${state.orderType === 'pickup' ? 'checked' : ''}> À emporter</label>
          <label><input type="radio" name="order_type" value="delivery" ${state.orderType === 'delivery' ? 'checked' : ''}> Livraison</label></div>
        <div class="form-grid"><div class="field" id="addr-field" ${state.orderType === 'delivery' ? '' : 'hidden'}><label for="address">Adresse de livraison</label><input id="address" name="address" value="${esc(me.address || '')}" autocomplete="street-address"></div>
          <div class="field"><label for="phone">Téléphone</label><input id="phone" name="phone" value="${esc(me.phone || '')}" autocomplete="tel"></div></div>
        <div class="field"><label for="note">Note pour le restaurant (facultatif)</label><textarea id="note" name="note" rows="2" maxlength="300" placeholder="Allergies, sans oignon, étage…"></textarea></div></section>
      <section class="card"><h2>Paiement</h2>
        <div class="segmented" role="radiogroup" aria-label="Mode de paiement">
          <label><input type="radio" name="payment_method" value="card" checked> Carte bancaire</label>
          <label><input type="radio" name="payment_method" value="cash"> À la réception</label></div>
        <div id="card-fields"><div class="field"><label for="cnum">Numéro de carte</label><input id="cnum" name="number" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242"></div>
          <div class="form-grid"><div class="field"><label for="cexp">Expiration (MM/AA)</label><input id="cexp" name="expiry" inputmode="numeric" autocomplete="cc-exp" placeholder="12/30" maxlength="5"></div>
            <div class="field"><label for="ccvv">Cryptogramme</label><input id="ccvv" name="cvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4" placeholder="123"></div></div>
          <p class="hint small muted">Paiement simulé pour la démonstration : utilisez 4242 4242 4242 4242 (accepté) ou 4000 0000 0000 0002 (refusé). Seuls les 4 derniers chiffres sont conservés.</p></div></section></div>
      <aside class="sticky"><div class="receipt" id="co-receipt"></div><button class="btn block" id="pay-btn" style="margin-top:14px"></button></aside></div></form>`, 'Caisse');
  paintCheckout();
}

function paintCheckout() {
  const c = state.cart; if (!c || !$('#co-receipt')) return;
  const card = ($('input[name="payment_method"]:checked') || {}).value !== 'cash';
  $('#co-receipt').innerHTML = `<div class="checkout-receipt-heading"><span class="section-kicker">Votre commande</span><h2>Récapitulatif</h2><div class="sub">${state.orderType === 'delivery' ? 'Livraison' : 'À emporter'}</div></div>
    ${c.lines.map((l) => `<div class="checkout-line">${cartThumb(l)}<span class="checkout-line-name"><b>${l.qty} × ${esc(l.name)}</b><small>${money(l.unit_price)} l’unité</small></span><strong>${money(l.line_total)}</strong></div>`).join('')}<hr>
    ${receiptLines(c.totals, { promo: c.promo_code, orderType: state.orderType })}`;
  $('#pay-btn').textContent = card ? `Payer ${money(c.totals.total)}` : `Confirmer (${money(c.totals.total)} à la réception)`;
  $('#card-fields').hidden = !card;
  $('#addr-field').hidden = state.orderType !== 'delivery';
}

// ======================= Commandes (client) =======================
const orderSummary = (o) => (o.lines.map((l) => `${l.qty} × ${l.label}`).join(', '));

function historyStatus(status) { return STATUS[status] || status || 'Statut inconnu'; }
const historyActorRole = (role) => ({ customer: 'Client', admin: 'Administrateur', system: 'Système' }[role] || role || 'Système');

function historyMarkup(events, { scope, currentStatus = '', loading = false, error = '' } = {}) {
  const title = `<div class="order-history__heading"><h2>Historique de la commande</h2>${currentStatus ? `<span class="small">Statut actuel : <span class="status ${/^[a-z_]+$/.test(currentStatus) ? currentStatus : ''}">${esc(historyStatus(currentStatus))}</span></span>` : ''}</div>`;
  if (loading) return `${title}<p class="muted" role="status">Chargement de l’historique…</p>`;
  if (error) return `${title}<div class="error-box" role="alert">${esc(error)}</div><button class="btn secondary small" data-act="history-retry" data-scope="${scope}">Réessayer</button>`;
  if (!events.length) return `${title}<p class="muted">Aucun événement d’historique pour cette commande.</p>`;
  return `${title}<ol class="order-history__list">${events.map((event) => {
    const synthetic = event.old_status == null && event.actor_role === 'system';
    const initial = event.old_status == null;
    const safeStatus = /^[a-z_]+$/.test(event.new_status || '') ? event.new_status : 'pending';
    const eventTitle = synthetic ? 'État observé lors de l’activation de l’historique'
      : initial ? 'Commande créée' : `${historyStatus(event.old_status)} → ${historyStatus(event.new_status)}`;
    const description = event.description || (synthetic ? 'Ce statut a été relevé lors de l’initialisation. Les transitions antérieures ne sont pas disponibles.' : '');
    const actor = event.actor_name || (event.actor_user_id ? `Utilisateur n° ${event.actor_user_id}` : 'Système');
    return `<li class="order-history__event ${synthetic ? 'is-synthetic' : ''}">
      <span class="order-history__marker status-${safeStatus}" aria-hidden="true">${synthetic ? 'i' : initial ? '＋' : '✓'}</span>
      <div class="order-history__content">
        <div class="row between"><strong>${esc(eventTitle)}</strong><span class="status ${safeStatus}">${esc(historyStatus(event.new_status))}</span></div>
        <time class="muted small" datetime="${esc(event.created_at)}">${fmtHistoryDate(event.created_at)}</time>
        ${scope === 'admin' ? `<p class="small order-history__actor">${esc(actor)} · ${esc(historyActorRole(event.actor_role))}</p>` : ''}
        ${description ? `<p class="small order-history__description">${esc(description)}</p>` : ''}
      </div>
    </li>`;
  }).join('')}</ol>`;
}

async function fetchOrderHistory(slot, scope) {
  if (!slot?.isConnected) return;
  const id = slot.dataset.orderId;
  const currentStatus = slot.dataset.currentStatus || '';
  slot.innerHTML = historyMarkup([], { scope, currentStatus, loading: true });
  try {
    const url = scope === 'admin' ? `/admin/orders/${encodeURIComponent(id)}/history` : `/orders/${encodeURIComponent(id)}/history`;
    const events = await api('GET', url);
    if (!slot.isConnected || slot.dataset.orderId !== id) return;
    slot.innerHTML = historyMarkup(Array.isArray(events) ? events : [], { scope, currentStatus });
  } catch (error) {
    if (!slot.isConnected || slot.dataset.orderId !== id) return;
    slot.innerHTML = historyMarkup([], { scope, currentStatus, error: error.message || 'Impossible de charger l’historique.' });
  }
}

async function viewOrders() {
  loading();
  const orders = await api('GET', '/orders');
  if (!orders.length) return view('<div class="empty orders-empty"><div class="empty-illustration" aria-hidden="true"><span>\u{1F37D}</span><i>\u2733</i><i>\u2726</i></div><h2>Aucune commande pour le moment</h2><p>Vos prochaines d\u00e9couvertes gourmandes et leur suivi appara\u00eetront ici.</p><a class="btn" href="#/">D\u00e9couvrir la carte</a></div>', 'Mes commandes');
  if (!state.items.length || !state.menus.length) {
    try {
      const [items, menus] = await Promise.all([api('GET', '/items'), api('GET', '/menus')]);
      state.items = items; state.menus = menus;
    } catch { /* Les commandes restent consultables si le catalogue est indisponible. */ }
  }
  const completed = orders.filter((order) => order.status === 'delivered');
  const active = orders.filter((order) => ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(order.status));
  const totalSpent = completed.reduce((sum, order) => sum + order.total, 0);
  const counts = { all: orders.length, pending: orders.filter((o) => o.status === 'pending').length,
    preparing: orders.filter((o) => ['confirmed', 'preparing'].includes(o.status)).length,
    ready: orders.filter((o) => ['ready', 'out_for_delivery'].includes(o.status)).length,
    delivered: completed.length, cancelled: orders.filter((o) => o.status === 'cancelled').length };
  const filters = [['all', 'Toutes'], ['pending', 'En attente'], ['preparing', 'En pr\u00e9paration'], ['ready', 'Pr\u00eates'], ['delivered', 'Termin\u00e9es'], ['cancelled', 'Annul\u00e9es']];
  const stepIndex = (status) => ({ pending: 0, confirmed: 0, preparing: 1, ready: 2, out_for_delivery: 2, delivered: 3 })[status] ?? -1;
  const steps = ['Valid\u00e9e', 'Pr\u00e9par\u00e9e', 'Pr\u00eate', 'Termin\u00e9e'];
  const orderImage = (o) => {
    const first = o.lines?.[0];
    const asset = first ? catalogAsset(first) : null;
    const src = first && (PHOTO_OVERRIDES[String(first.label || '').trim().toLocaleLowerCase('fr-FR')] || first.image || asset?.image);
    return src ? `<img src="${esc(src)}" alt="${esc(first.label)}" loading="lazy" decoding="async">` : '<span aria-hidden="true">\u{1F372}</span>';
  };
  const timeline = (o) => o.status === 'cancelled' ? '<div class="order-progress-cancelled">Cette commande a \u00e9t\u00e9 annul\u00e9e</div>' : `<ol class="order-progress" aria-label="Progression : ${esc(STATUS[o.status] || o.status)}">${steps.map((label, i) => `<li class="${i < stepIndex(o.status) ? 'is-done' : ''} ${i === stepIndex(o.status) ? 'is-current' : ''}" ${i === stepIndex(o.status) ? 'aria-current="step"' : ''}><span>${i < stepIndex(o.status) ? '\u2713' : i + 1}</span><small>${label}</small></li>`).join('')}</ol>`;
  view(`<div class="orders-page"><section class="orders-hero"><div class="orders-hero-copy"><span class="section-kicker">Votre historique</span><h1>Mes commandes</h1><p>Retrouvez toutes vos commandes et suivez leur \u00e9tat en temps r\u00e9el.</p><i aria-hidden="true"></i></div><div class="orders-hero-photo" role="img" aria-label="Cuisine g\u00e9n\u00e9reuse et conviviale"></div></section>
    <section class="order-overview" aria-label="R\u00e9sum\u00e9 de vos commandes"><article><span class="stat-icon">\u25a3</span><b>${orders.length}</b><span>Total des commandes</span></article><article><span class="stat-icon stat-green">\u2713</span><b>${completed.length}</b><span>Commandes termin\u00e9es</span></article><article><span class="stat-icon stat-orange">\u25f7</span><b>${active.length}</b><span>Commandes en cours</span></article><article><span class="stat-icon stat-rose">TND</span><b>${money(totalSpent)}</b><span>Total d\u00e9pens\u00e9</span></article></section>
    <div class="orders-toolbar"><div class="order-filter-bar" role="group" aria-label="Filtrer les commandes">${filters.map(([value, label]) => `<button type="button" class="chip" data-act="order-filter" data-status="${value}" aria-pressed="${state.ordersFilter === value}">${label}<span>${counts[value]}</span></button>`).join('')}</div></div>
    <div class="stack order-list">${orders.map((o) => `<article class="card order-card order-card-premium" data-status="${o.status}"><div class="order-visual">${orderImage(o)}</div><div class="order-main"><div class="order-card-head"><div><span class="section-kicker">Commande n\u00b0 ${esc(o.id)}</span><time datetime="${esc(o.created_at)}">${fmtDate(o.created_at)}</time></div><span class="status ${o.status}">${esc(STATUS[o.status] || o.status)}</span></div><div class="order-card-meta"><span>\u2302 ${o.order_type === 'delivery' ? 'Livraison' : '\u00c0 emporter'}</span><span>\u25f7 ${o.payment_method === 'card' ? 'Carte bancaire' : 'Paiement \u00e0 la r\u00e9ception'}</span></div><p class="order-card-summary">${esc(orderSummary(o))}</p>${timeline(o)}</div><div class="order-side"><strong class="price">${money(o.total)}</strong><button class="btn secondary small" data-act="reorder" data-id="${esc(o.id)}">Recommander</button><a class="btn small" href="#/orders/${encodeURIComponent(o.id)}">Voir les d\u00e9tails <span aria-hidden="true">\u2192</span></a></div></article>`).join('')}</div></div>`, 'Mes commandes');
  if (state.ordersFilter !== 'all') actions['order-filter']({ dataset: { status: state.ordersFilter } });
}

function trackHtml(o) {
  if (o.status === 'cancelled') return '';
  const steps = ['pending', 'confirmed', 'preparing', 'ready', ...(o.order_type === 'delivery' ? ['out_for_delivery'] : []), 'delivered'];
  const idx = steps.indexOf(o.status);
  const label = { pending: 'Reçue', ...STATUS };
  return `<ol class="track" aria-label="Suivi de la commande">${steps.map((s, i) => `<li class="${i <= idx ? 'done' : ''}" ${i === idx ? 'aria-current="step"' : ''}>${label[s]}</li>`).join('')}</ol>`;
}

function orderReceipt(o) {
  return `<div class="receipt"><h2>Commande n° ${o.id}</h2><div class="sub">${fmtDate(o.created_at)}</div>
    ${o.lines.map((l) => `<div class="line"><span>${l.qty} × ${esc(l.label)}</span><span>${money(l.line_total)}</span></div>`).join('')}<hr>
    ${receiptLines(o, { promo: o.promo_code, orderType: o.order_type })}<hr>
    <div class="line info"><span>Paiement</span><span>${o.payment.method === 'card' ? 'Carte •••• ' + esc(o.payment.card_last4) : 'À la réception'}</span></div>
    <div class="line info"><span>Statut du paiement</span><span>${PAY[o.payment_status] || o.payment_status}</span></div>
    ${o.payment.reference ? `<div class="line info"><span>Référence</span><span>${esc(o.payment.reference)}</span></div>` : ''}</div>`;
}

async function viewOrder(id) {
  clearInterval(state.timer);
  state.timer = null;
  loading();
  const o = await api('GET', '/orders/' + id);
  if (location.hash !== `#/orders/${id}`) return;
  const active = !['delivered', 'cancelled'].includes(o.status);
  view(`<div class="page-head"><div><a href="#/orders" class="small">← Mes commandes</a><h1>Commande n° ${o.id} <span class="status ${o.status}" style="vertical-align:middle">${STATUS[o.status]}</span></h1></div></div>
    <div class="two-col"><div class="stack"><section class="card"><h2>Suivi</h2>${trackHtml(o) || '<p class="muted">Cette commande a été annulée.</p>'}
        ${active ? '<p class="small muted">Cette page se met à jour automatiquement.</p>' : ''}</section>
      <section class="card order-history" id="order-history-slot" data-order-id="${o.id}" data-current-status="${esc(o.status)}">${historyMarkup([], { scope: 'customer', currentStatus: o.status, loading: true })}</section>
      <section class="card"><h2>${o.order_type === 'delivery' ? 'Livraison' : 'Retrait au restaurant'}</h2>
        ${o.order_type === 'delivery' ? `<p style="margin:0">${esc(o.address)}</p>` : '<p style="margin:0">Présentez le numéro de commande au comptoir.</p>'}
        <p class="muted small" style="margin:6px 0 0">Tél. ${esc(o.phone)}${o.note ? ' · Note : ' + esc(o.note) : ''}</p></section>
      ${o.status === 'pending' ? `<button class="btn danger" data-act="cancel" data-id="${o.id}">Annuler la commande</button>` : ''}
      <button class="btn secondary" data-act="reorder" data-id="${o.id}">Commander à nouveau</button>
      ${o.status === 'delivered' ? (o.review
        ? `<section class="card"><h2>Votre avis</h2><p class="rating">${'★'.repeat(o.review.rating)}${'☆'.repeat(5 - o.review.rating)}</p><p>${esc(o.review.comment || '')}</p></section>`
        : `<section class="card"><h2>Comment c'était ?</h2><form data-form="review" data-id="${o.id}" data-rating="0">
            <div class="stars" role="group" aria-label="Note">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-act="star" data-n="${n}" aria-label="${n} sur 5">★</button>`).join('')}</div>
            <div class="field" style="margin-top:10px"><label for="comment">Commentaire (facultatif)</label><textarea id="comment" name="comment" rows="2" maxlength="500"></textarea></div>
            <button class="btn">Envoyer mon avis</button></form></section>`) : ''}
      ${o.status === 'delivered' ? `<section class="card" data-complaint-section><h2>Signaler un problème</h2>
        <form data-form="complaint" data-id="${o.id}">
          <div class="field"><label for="complaint-category-${o.id}">Catégorie</label><input id="complaint-category-${o.id}" name="category" required minlength="2" maxlength="80" autocomplete="off"></div>
          <div class="field" style="margin-top:10px"><label for="complaint-description-${o.id}">Description</label><textarea id="complaint-description-${o.id}" name="description" rows="4" required minlength="10" maxlength="2000"></textarea></div>
          <button class="btn">Envoyer la réclamation</button>
        </form></section>` : ''}
      ${o.status === 'delivered' && o.points_earned ? `<p class="badge accent">+${o.points_earned} points de fidélité</p>` : ''}</div>
      <aside>${orderReceipt(o)}</aside></div>`, `Commande ${o.id}`);
  fetchOrderHistory($('#order-history-slot'), 'customer');
  if (active) state.timer = setInterval(async () => {
    if (!location.hash.startsWith('#/orders/' + id)) return clearInterval(state.timer);
    try { const n = await api('GET', '/orders/' + id); if (n.status !== o.status) viewOrder(id); } catch { /* ignoré */ }
  }, 15000);
}

// ======================= Profil & favoris =======================
async function viewProfile() {
  const me = await api('GET', '/me'); state.user = me;
  const next = me.points < 200 ? { name: 'Argent', at: 200 } : me.points < 500 ? { name: 'Or', at: 500 } : null;
  const tierKey = String(me.tier || 'Bronze').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const pointsFormatted = Number(me.points || 0).toLocaleString('fr-FR');
  view(`
    <section class="profile-hero">
      <div class="profile-hero-inner">
        <div class="profile-hero-copy">
          <h1>Mon profil</h1>
          <p class="profile-hero-sub">Gérez vos informations personnelles, votre mot de passe et votre fidélité.</p>
        </div>
        <button type="button" class="profile-logout-btn" data-act="logout">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>
          <span>Se déconnecter</span>
        </button>
      </div>
    </section>

    <div class="profile-layout">
      <div class="profile-main-col">
        <section class="profile-card">
          <div class="profile-card-head">
            <div class="profile-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </div>
            <div>
              <h2>Mes informations</h2>
              <p>Consultez et mettez à jour vos informations personnelles.</p>
            </div>
          </div>
          <div id="form-error"></div>
          <form data-form="profile" novalidate>
            <div class="profile-info-row3">
              <div class="profile-field">
                <label for="pname"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span>Nom</span></label>
                <input id="pname" name="name" value="${esc(me.name)}" required>
              </div>
              <div class="profile-field">
                <label for="pmail"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span>Email</span></label>
                <input id="pmail" value="${esc(me.email)}" disabled>
              </div>
              <div class="profile-field">
                <label for="pphone"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z"/></svg><span>Téléphone</span></label>
                <input id="pphone" name="phone" value="${esc(me.phone || '')}" autocomplete="tel">
              </div>
            </div>
            <div class="profile-info-row-addr">
              <div class="profile-field">
                <label for="paddr"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg><span>Adresse de livraison</span></label>
                <input id="paddr" name="address" value="${esc(me.address || '')}" autocomplete="street-address">
              </div>
              <div class="profile-deco" aria-hidden="true">
                <svg viewBox="0 0 64 64"><path d="M10 42h44M14 42c0-10 8-18 18-18s18 8 18 18"/><path d="M32 24v-4M28 20h8M8 46h48"/></svg>
              </div>
            </div>
            <button type="submit" class="profile-save-btn">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>
              <span>Enregistrer</span>
            </button>
          </form>
        </section>

        <section class="profile-card">
          <div class="profile-card-head">
            <div class="profile-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            </div>
            <div>
              <h2>Mot de passe</h2>
              <p>Modifiez votre mot de passe pour plus de sécurité.</p>
            </div>
          </div>
          <div id="pw-error"></div>
          <form data-form="password" novalidate>
            <div class="profile-pw-grid">
              <div class="profile-field">
                <label for="cur"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9-9M17 6l2 2M14 9l2 2"/></svg><span>Mot de passe actuel</span></label>
                <div class="profile-pw-wrap">
                  <input id="cur" name="current" type="password" autocomplete="current-password">
                  <span class="profile-pw-toggle" role="button" tabindex="0" data-act="toggle-password" data-target="cur" aria-label="Afficher la saisie" aria-pressed="false" title="Afficher / masquer">
                    <svg class="icon-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                    <svg class="icon-eye-off" viewBox="0 0 24 24" aria-hidden="true" hidden><path d="M3 3l18 18M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5M9.9 5.3A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17 17 0 0 1-3.2 4M6.6 6.6C4 8.3 2 12 2 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.2-.9"/></svg>
                  </span>
                </div>
              </div>
              <div class="profile-field">
                <label for="nxt"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><span>Nouveau mot de passe</span></label>
                <div class="profile-pw-wrap">
                  <input id="nxt" name="next" type="password" autocomplete="new-password">
                  <span class="profile-pw-toggle" role="button" tabindex="0" data-act="toggle-password" data-target="nxt" aria-label="Afficher la saisie" aria-pressed="false" title="Afficher / masquer">
                    <svg class="icon-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                    <svg class="icon-eye-off" viewBox="0 0 24 24" aria-hidden="true" hidden><path d="M3 3l18 18M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5M9.9 5.3A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17 17 0 0 1-3.2 4M6.6 6.6C4 8.3 2 12 2 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.2-.9"/></svg>
                  </span>
                </div>
                <div class="hint">8 caractères minimum.</div>
              </div>
              <div class="profile-deco" aria-hidden="true">
                <svg viewBox="0 0 64 64"><path d="M32 8 14 15v15c0 12 7.5 21.5 18 26 10.5-4.5 18-14 18-26V15L32 8Z"/><rect x="24" y="29" width="16" height="12" rx="2"/><path d="M28 29v-4a4 4 0 0 1 8 0v4"/></svg>
              </div>
            </div>
            <button type="submit" class="profile-pw-btn">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9-9M17 6l2 2M14 9l2 2"/></svg>
              <span>Changer le mot de passe</span>
            </button>
          </form>
        </section>
      </div>

      <aside class="profile-loyalty-card">
        <div class="profile-loyalty-top">
          <div>
            <div class="profile-loyalty-head">
              <svg class="profile-loyalty-crown" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m3 18 2-10 5 4 2-6 2 6 5-4 2 10H3Zm1 2h16v2H4v-2Z"/></svg>
              <h2>Fidélité</h2>
            </div>
            <div class="profile-loyalty-points-box">
              <span class="profile-loyalty-points">${esc(pointsFormatted)}</span>
              <span class="profile-loyalty-unit">points</span>
            </div>
          </div>
          <div class="profile-loyalty-gift" aria-hidden="true">
            <svg viewBox="0 0 96 96" width="90" height="90">
              <defs>
                <linearGradient id="giftBoxGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFE082"/><stop offset="100%" stop-color="#D99B26"/></linearGradient>
                <linearGradient id="giftRibbonRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F26444"/><stop offset="100%" stop-color="#A82D18"/></linearGradient>
              </defs>
              <rect x="20" y="42" width="56" height="40" rx="6" fill="url(#giftBoxGold)"/>
              <rect x="16" y="32" width="64" height="14" rx="5" fill="#F8CA57"/>
              <rect x="43" y="32" width="10" height="50" fill="url(#giftRibbonRed)"/>
              <rect x="16" y="36" width="64" height="6" fill="url(#giftRibbonRed)"/>
              <path d="M48 32c-8-12-20-10-18 0 1 5 10 4 18 0Zm0 0c8-12 20-10 18 0-1 5-10 4-18 0Z" fill="url(#giftRibbonRed)"/>
              <circle cx="14" cy="24" r="2.2" fill="#FFE082"/>
              <circle cx="82" cy="22" r="2.8" fill="#FFE082"/>
              <path d="M75 13l1.5 3.5L80 18l-3.5 1.5L75 23l-1.5-3.5L70 18l3.5-1.5Z" fill="#FFF2B2"/>
            </svg>
          </div>
        </div>
        <div class="profile-loyalty-tier-row">
          <span>Niveau</span>
          <span class="profile-tier-badge tier-${esc(tierKey)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 18 2-10 5 4 2-6 2 6 5-4 2 10H3Z"/></svg>
            <span>${esc(me.tier)}</span>
          </span>
        </div>
        <div class="profile-loyalty-info">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 10v6"/><circle cx="12" cy="7.5" r="0.8" fill="currentColor"/></svg>
          <span>1 point gagné par ${esc(state.config.currency)} dépensé, crédité quand la commande est terminée.${next ? ` Encore ${next.at - me.points} points pour le niveau ${next.name}.` : ''}</span>
        </div>
        <a class="profile-loyalty-btn" href="#/orders">
          <span class="profile-loyalty-btn-label">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
            <span>Voir mon historique</span>
          </span>
          <span aria-hidden="true">→</span>
        </a>
      </aside>
    </div>`, 'Mon profil');
}

function favCard(i) {
  const hasRealRating = i.rating != null && Number(i.rating) > 0;
  return `<article class="fav-card ${i.available ? '' : 'soldout'}">
    <div class="fav-card-media ${tileClass(i.category_id)}">
      <span class="dish-placeholder" aria-hidden="true">${esc(i.emoji || '🍽️')}</span>
      ${photo(i)}
      <span class="fav-card-cat">${esc(i.category_name || 'Cuisine maison')}</span>
      <button type="button" class="fav-card-heart" data-act="fav" data-id="${i.id}" aria-pressed="true" aria-label="Retirer des favoris : ${esc(i.name)}" title="Retirer des favoris">♥</button>
    </div>
    <div class="fav-card-body">
      <h3>${esc(i.name)}</h3>
      <div class="fav-card-badges">
        ${i.available ? '<span class="badge availability">Disponible</span>' : `<span class="badge out-stock">${i.stock_status === 'out' ? 'Épuisé' : 'Indisponible'}</span>`}
        ${i.spicy ? '<span class="badge warn">Épicé</span>' : ''}
        ${i.vegetarian ? '<span class="badge veg">Végétarien</span>' : ''}
        ${i.stock_status === 'low' ? '<span class="badge low-stock">Stock faible</span>' : ''}
      </div>
      <p class="fav-card-desc">${esc(i.description || '')}</p>
      ${hasRealRating ? `<div class="fav-card-rating"><span class="fav-star" aria-hidden="true">★</span><strong>${esc(i.rating)}</strong>${i.reviews_count ? `<span class="fav-reviews-count">(${esc(i.reviews_count)} avis)</span>` : ''}</div>` : ''}
      <div class="fav-card-foot">
        <span class="fav-card-price">${money(i.price)}</span>
        ${i.available
          ? `<button type="button" class="fav-card-add" data-act="add" data-item="${i.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.4L22 8H7"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span>Ajouter au panier</span></button>`
          : `<button type="button" class="btn small unavailable-action" disabled aria-label="${i.stock_status === 'out' ? 'Rupture de stock' : 'Article indisponible'}">${i.stock_status === 'out' ? 'Épuisé' : 'Indisponible'}</button>`}
      </div>
    </div>
  </article>`;
}

function renderFavoritesGrid() {
  const list = [...(state.favsList || [])];
  const sort = state.favSort || 'recent';
  if (sort === 'old') list.reverse();
  else if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const grid = $('#fav-grid');
  if (grid) grid.innerHTML = list.map(favCard).join('');
}

async function viewFavorites() {
  loading();
  const favs = await api('GET', '/favorites');
  state.favorites = new Set(favs.map((f) => f.id));
  state.favsList = favs;
  state.items = state.items.length ? state.items : favs;
  const sort = state.favSort || 'recent';
  view(`
    <section class="fav-hero">
      <div class="fav-hero-inner">
        <div class="fav-hero-copy">
          <div class="fav-hero-kicker"><span class="fav-hero-line" aria-hidden="true"></span><span>À RETROUVER QUAND VOUS VOULEZ</span></div>
          <h1>Vos coups de <span class="fav-hero-gold">cœur</span></h1>
          <p>Les plats que vous aimez, toujours à portée de main.</p>
        </div>
        <div class="fav-hero-glow" aria-hidden="true">
          <svg viewBox="0 0 64 64"><path d="M32 54S10 40 10 23a12 12 0 0 1 22-6.7A12 12 0 0 1 54 23c0 17-22 31-22 31Z"/><path d="M51 9l2 4m4-1l-4 3m2-8v3"/></svg>
        </div>
      </div>
    </section>
    ${favs.length ? `
      <div class="fav-toolbar">
        <div class="fav-count-pill">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5A5.5 5.5 0 0 1 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3A5.5 5.5 0 0 1 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"/></svg>
          <span id="fav-count">${favs.length} favori(s)</span>
        </div>
        <label class="fav-sort-label" for="fav-sort">
          <span>Trier par</span>
          <select id="fav-sort">
            <option value="recent" ${sort === 'recent' ? 'selected' : ''}>Ajout récent</option>
            <option value="old" ${sort === 'old' ? 'selected' : ''}>Ajout ancien</option>
            <option value="price-asc" ${sort === 'price-asc' ? 'selected' : ''}>Prix croissant</option>
            <option value="price-desc" ${sort === 'price-desc' ? 'selected' : ''}>Prix décroissant</option>
            <option value="name" ${sort === 'name' ? 'selected' : ''}>Nom A-Z</option>
          </select>
        </label>
      </div>
      <div class="fav-grid" id="fav-grid"></div>
    ` : `
      <div class="fav-empty">
        <div class="fav-empty-illus" aria-hidden="true">
          <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34"/><path d="M40 56S22 44.5 22 31.5A9.5 9.5 0 0 1 40 26a9.5 9.5 0 0 1 18 5.5C58 44.5 40 56 40 56Z"/></svg>
        </div>
        <h2>Votre liste est encore vide</h2>
        <p>Découvrez notre carte et ajoutez vos plats préférés pour les retrouver facilement.</p>
        <a class="btn fav-empty-btn" href="#/">Découvrir la carte</a>
      </div>
    `}`, 'Vos coups de cœur');
  if (favs.length) renderFavoritesGrid();
}

// ======================= Boîte de dialogue / formulaires génériques =======================
function fieldHtml(f, v) {
  const id = 'f_' + f.name; const req = f.required ? 'required' : '';
  const hint = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : '';
  switch (f.type) {
    case 'textarea': return `<div class="field"><label for="${id}">${esc(f.label)}</label><textarea id="${id}" name="${f.name}" rows="2" ${req}>${esc(v ?? '')}</textarea>${hint}</div>`;
    case 'select': return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" name="${f.name}">${f.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${hint}</div>`;
    case 'checkbox': return `<div class="field"><label class="check"><input type="checkbox" name="${f.name}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>${hint}</div>`;
    case 'money': return `<div class="field"><label for="${id}">${esc(f.label)}</label><input id="${id}" name="${f.name}" inputmode="decimal" value="${v == null || v === '' ? '' : (v / 100).toFixed(2)}" ${req}>${hint}</div>`;
    case 'mult': return `<div class="field"><label>${esc(f.label)}</label><div class="mult-select-list">${f.options.map((o) => {
      const cur = (v || []).find((x) => String(x.item_id) === String(o.value));
      return `<div class="mult-select-row"><label class="check"><input type="checkbox" data-mult="${f.name}" value="${esc(o.value)}" ${cur ? 'checked' : ''}> <span>${esc(o.label)}</span></label>
        <input type="number" min="1" max="10" value="${cur ? cur.qty : 1}" data-qty-for="${esc(o.value)}" aria-label="Quantité pour ${esc(o.label)}"></div>`;
    }).join('')}</div>${hint}</div>`;
    default: return `<div class="field"><label for="${id}">${esc(f.label)}</label><input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(v ?? '')}" ${f.readonly ? 'readonly' : ''} ${req}>${hint}</div>`;
  }
}

function collect(fields, form) {
  const out = {};
  for (const f of fields) {
    const el = form.elements[f.name];
    if (f.type === 'checkbox') out[f.name] = el.checked;
    else if (f.type === 'money') {
      const raw = el.value.trim();
      if (!raw) { if (f.required) throw new Error(`${f.label} est requis`); out[f.name] = 0; continue; }
      const c = toCents(raw); if (!Number.isFinite(c) || c < 0) throw new Error(`${f.label} invalide`);
      out[f.name] = c;
    } else if (f.type === 'mult') {
      out[f.name] = $$(`[data-mult="${f.name}"]:checked`, form).map((c) => ({ item_id: Number(c.value), qty: Number($(`[data-qty-for="${c.value}"]`, form).value) || 1 }));
    } else if (f.type === 'select' && f.num) out[f.name] = Number(el.value);
    else out[f.name] = el.value.trim();
  }
  return out;
}

function openForm({ title, fields, values = {}, submit = 'Enregistrer', onSubmit }) {
  const d = $('#dialog');
  d.setAttribute('aria-labelledby', 'dlg-title');
  d.innerHTML = `<header class="admin-dialog-heading"><span class="admin-section-kicker">Espace de gestion</span><h2 id="dlg-title">${esc(title)}</h2><p>Renseignez les informations ci-dessous.</p></header><div id="dlg-error"></div><form id="dlg-form" class="admin-form" novalidate>${fields.map((f) => fieldHtml(f, values[f.name])).join('')}
    <div class="admin-dialog-actions"><button type="button" class="btn btn-cancel" data-act="close">Annuler</button><button class="btn btn-confirm">${esc(submit)}</button></div></form>`;
  d.showModal();
  $('#dlg-form').onsubmit = async (e) => {
    e.preventDefault();
    try { await onSubmit(collect(fields, e.target)); d.close(); }
    catch (err) { $('#dlg-error').innerHTML = `<div class="error-box" role="alert">${esc(err.message)}</div>`; }
  };
}

// ======================= Administration =======================
const ADMIN_ICONS = {
  eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  bag: '<path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  scooter: '<circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/><path d="M9 17.5h5.5l2-5.5H13l-1-3H8v4.5M14.5 9h3.5l1.5 3M5 11h5v3H5z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C9.5 3 12 8 12 8s2.5-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6m4-6v6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
  more: '<circle cx="12" cy="5.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.5" fill="currentColor" stroke="none"/>',
  coins: '<ellipse cx="10" cy="7" rx="6" ry="2.5"/><path d="M4 7v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7"/><path d="M4 11v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4"/>',
  award: '<circle cx="12" cy="9" r="5"/><path d="m9 13.5-1 7 4-2.2 4 2.2-1-7"/>',
  cart: '<path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.4L22 8H7"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v6m4-6v6"/>',
  filter: '<path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  database: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V5.5"/><path d="M4.5 12v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V12"/>',
  shield: '<path d="M12 3 4.5 6v6c0 5 3.4 8.5 7.5 9.5 4.1-1 7.5-4.5 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.2 1.5 1.3 2.4h5c.1-.9.6-1.8 1.3-2.4A6 6 0 0 0 12 3Z"/>',
  play: '<path d="m7 5 11 7-11 7V5Z"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  refresh: '<path d="M20 11a8.1 8.1 0 0 0-15.5-2m-.5-4v4h4"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  save: '<path d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/><path d="M8 4v5h7V4M8 21v-6h8v6"/>',
  crown: '<path d="M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4L3 18Z"/><path d="M4 21h16"/>',
  truck: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7v-6Z"/><circle cx="7.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  menus: '<path d="M4 17h16M5 17a7 7 0 0 1 14 0M12 7V5m-2 0h4M3 20h18"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a2 2 0 0 0-2 2v1a3 3 0 0 0 3 3h2m8-6h3a2 2 0 0 1 2 2v1a3 3 0 0 1-3 3h-2M12 13v5m-4 3h8"/>',
  layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 4.5 5 5.5 5 9s-5 4.5-5 9m10-18c0 4.5-5 5.5-5 9s5 4.5 5 9"/>',
  cancelled: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
  sidebar: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  dashboard: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
  orders: '<path d="M8 4h8l3 3v14H5V4h3Z"/><path d="M8 4v4h8V4M8 12h8M8 16h5"/>',
  stock: '<path d="M4 19V9m5 10V5m5 14v-7m5 7V3"/><path d="M2 21h20"/>',
  items: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.7 7.5 4.4 7.5-4.4M12 12v9"/>',
  categories: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  menus: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5ZM4 17a2.5 2.5 0 0 1 2.5-2.5H20M8 7h8M8 10h6"/>',
  promos: '<path d="M4 5h16v4a3 3 0 0 0 0 6v4H4v-4a3 3 0 0 0 0-6V5Z"/><path d="m9 14 6-6M9 8h.01M15 14h.01"/>',
  customers: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6m3-3h-6"/>',
  revenue: '<path d="M3 3v18h18M7 14l4-4 4 3 6-7"/><path d="M17 6h4v4"/>',
  today: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  basket: '<path d="m5 9 2 11h10l2-11M3 9h18M8 9l4-5 4 5"/>',
  rating: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  alert: '<path d="m10.3 4.3-7 12.1A2 2 0 0 0 5 19.5h14a2 2 0 0 0 1.7-3.1l-7-12.1a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',
  available: '<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="9"/>',
  total: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="7" cy="7" r="1"/><circle cx="7" cy="12" r="1"/><circle cx="7" cy="17" r="1"/>',
  empty: '<path d="M4 7h16l-1 13H5L4 7Z"/><path d="M9 7a3 3 0 0 1 6 0M9 12h6"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
};
const adminIcon = (name, size = 'md') => `<svg class="admin-icon admin-icon--${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ADMIN_ICONS[name] || ADMIN_ICONS.dashboard}</svg>`;
const TABS = [
  ['dashboard', 'Tableau de bord', 'dashboard'], ['orders', 'Commandes', 'orders'],
  ['stock', 'Stock', 'items'], ['supply', 'Approvisionnement', 'truck'], ['ai', 'Prévision IA', 'revenue'], ['text-to-sql', 'Questions SQL', 'search'], ['items', 'Articles', 'items'], ['categories', 'Catégories', 'categories'],
  ['menus', 'Menus', 'menus'], ['promos', 'Promotions', 'promos'], ['customers', 'Clients', 'customers'],
];
const ADMIN_META = {
  dashboard: ['Tableau de bord', 'Vue d’ensemble de l’activité et des points à suivre.'],
  orders: ['Commandes', 'Suivez les paiements et faites avancer les commandes.'],
  stock: ['Gestion du stock', 'Contrôlez les quantités disponibles et les mouvements.'],
  supply: ['Approvisionnement', 'Renseignez les délais, promotions et réceptions fournisseur.'],
  ai: ['Prévision IA', 'Estimez le risque de rupture des sept prochains jours à partir des données disponibles.'],
  'text-to-sql': ['Questions SQL', 'Interrogez les ventes avec une question en langage naturel.'],
  items: ['Articles', 'Gérez les plats, leurs informations et leur disponibilité.'],
  categories: ['Catégories', 'Organisez les articles de la carte.'],
  menus: ['Menus', 'Composez et gérez les offres du restaurant.'],
  promos: ['Promotions', 'Gérez les codes et leurs conditions d’utilisation.'],
  customers: ['Clients', 'Consultez les comptes et les points de fidélité.'],
};

function adminEmpty(icon, title, message) {
  return `<div class="admin-empty">${adminIcon(icon, 'lg')}<h3>${esc(title)}</h3><p>${esc(message)}</p></div>`;
}

function adminMedia(entity, icon = 'items') {
  return `<div class="admin-entity-media"><span class="admin-entity-placeholder">${adminIcon(icon, 'lg')}</span>${photo(entity)}</div>`;
}

function adminKpi(label, value, icon, tone, note = '') {
  return `<article class="adm-kpi adm-kpi--${tone}"><span class="adm-kpi__icon">${adminIcon(icon)}</span><div class="adm-kpi__body"><span class="adm-kpi__label">${esc(label)}</span><strong class="adm-kpi__value">${value}</strong>${note ? `<span class="adm-kpi__note">${note}</span>` : ''}</div></article>`;
}

function adminAccountHtml() {
  const u = state.user;
  const initial = esc((u?.name || 'A').trim().charAt(0).toUpperCase());
  const displayName = esc(u?.name || 'Administrateur');
  const entries = accessPolicy.accountMenuFor(u?.role);
  const itemsHtml = entries.map((entry, idx) => {
    const sep = idx > 0 ? '<hr class="admin-user-dropdown__divider">' : '';
    if (entry.action === 'logout') {
      return `${sep}<button type="button" class="admin-user-dropdown__item admin-user-dropdown__logout" role="menuitem" data-act="logout">${adminIcon('logout', 'sm')}<span>${esc(entry.label)}</span></button>`;
    }
    if (entry.action) {
      return `${sep}<button type="button" class="admin-user-dropdown__item" role="menuitem" data-act="${esc(entry.action)}">${adminIcon('dashboard', 'sm')}<span>${esc(entry.label)}</span></button>`;
    }
    return `${sep}<a class="admin-user-dropdown__item" role="menuitem" href="${esc(entry.href)}">${adminIcon('dashboard', 'sm')}<span>${esc(entry.label)}</span></a>`;
  }).join('');

  return `<div class="admin-user-dropdown">
    <button type="button" class="user-chip adm-user-chip admin-user-dropdown__trigger" data-act="admin-user-menu" aria-haspopup="menu" aria-expanded="false">
      <span class="account-avatar adm-user-avatar" aria-hidden="true">${initial}</span>
      <span class="account-name">${displayName}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </button>
    <div class="admin-user-dropdown__menu" role="menu" hidden>
      <div class="admin-user-dropdown__header">
        <span class="account-avatar adm-user-avatar" aria-hidden="true">${initial}</span>
        <div class="admin-user-dropdown__identity">
          <strong>${displayName}</strong>
          <span>Espace d’administration</span>
        </div>
      </div>
      <hr class="admin-user-dropdown__divider">
      ${itemsHtml}
    </div>
  </div>`;
}

async function viewAdmin(tab = 'dashboard') {
  if (state.user.role !== 'admin') return view(`<div class="admin-denied">${adminEmpty('customers', 'Accès réservé', 'Cette section est destinée aux administrateurs.')}</div>`);
  if (tab === 'ai') view('<p class="muted admin-ai-loading" role="status">Analyse automatique des articles en cours…</p>');
  else loading();
  const pages = { dashboard: adminDashboard, orders: adminOrders, stock: adminStock, supply: adminSupply, ai: adminAiPredictions, 'text-to-sql': adminTextToSql, items: adminItems, categories: adminCategories, menus: adminMenus, promos: adminPromos, customers: adminCustomers };
  const selected = pages[tab] ? tab : 'dashboard';
  const body = await pages[selected]();
  const [title, description] = ADMIN_META[selected];
  const today = new Date();
  const dateLabel = today.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const pendingOrders = Number(state.adminPendingCount || 0);
  const theme = document.documentElement.dataset.theme || 'light';
  const themeGlyph = theme === 'dark' ? '&#9788;' : '&#9790;';
  const isDashboard = selected === 'dashboard';
  view(`<div class="adm-layout">
    <div class="adm-backdrop" data-act="admin-sidebar-close" aria-hidden="true"></div>
    <aside class="adm-sidebar" aria-label="Menu d’administration">
      <a class="adm-brand" href="#/">
        <svg class="adm-brand-mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M10 23c-4-1-6-4-6-8 0-5 4-9 9-9 2 0 4 1 6 2 2-4 6-6 10-6 6 0 11 5 11 11 4 1 6 4 6 8 0 5-4 9-9 9H11c-5 0-9-3-9-7Z"/><path d="M11 29v12c0 3 5 5 13 5s13-2 13-5V29M14 34h6m8 0h6m-14 6h8"/></svg>
        <span class="adm-brand-copy"><strong>Mon-Resto</strong><small>Cuisine Maison</small></span>
      </a>
      <div class="adm-sidebar-section">${adminIcon('crown', 'sm')}<span>Administration</span></div>
      <nav class="adm-nav" aria-label="Navigation de l’administration">
        ${TABS.map(([key, label, icon]) => `<a class="adm-nav__link" href="#/admin/${key}" ${key === selected ? 'aria-current="page"' : ''}>${adminIcon(icon, 'sm')}<span class="adm-nav__label">${label}</span>${key === 'orders' && pendingOrders > 0 ? `<span class="adm-nav__badge" title="${pendingOrders} commande(s) en attente">${pendingOrders}</span>` : ''}</a>`).join('')}
      </nav>
      <div class="adm-sidebar-vignette" aria-hidden="true"></div>
    </aside>

    <div class="adm-main">
      <header class="adm-topbar">
        <div class="adm-topbar__left">
          <button type="button" class="adm-sidebar-toggle" data-act="admin-sidebar-toggle" aria-label="Afficher ou masquer le menu">
            ${adminIcon('sidebar', 'sm')}
          </button>
          <span class="adm-pill-badge">Administration</span>
          ${isDashboard ? '' : `<span class="adm-breadcrumb-sep" aria-hidden="true">/</span><span class="adm-breadcrumb-cur">${esc(title)}</span>`}
        </div>
        <div class="adm-topbar__right">
          <button type="button" class="icon-btn theme-toggle adm-theme-btn" data-act="theme" aria-label="${theme === 'dark' ? 'Activer le thème clair' : 'Activer le thème sombre'}" title="Thème clair / sombre">
            <span class="adm-theme-glyph" aria-hidden="true">${themeGlyph}</span>
          </button>
          ${adminAccountHtml()}
        </div>
      </header>

      <div class="adm-content">
        <header class="adm-hero ${isDashboard ? 'adm-hero--dashboard' : selected === 'orders' ? 'adm-hero--orders' : selected === 'stock' ? 'adm-hero--stock' : selected === 'supply' ? 'adm-hero--supply' : selected === 'ai' ? 'adm-hero--ai' : selected === 'text-to-sql' ? 'adm-hero--sql' : selected === 'items' ? 'adm-hero--items' : selected === 'categories' ? 'adm-hero--categories' : selected === 'menus' ? 'adm-hero--menus' : selected === 'promos' ? 'adm-hero--promos' : selected === 'customers' ? 'adm-hero--customers' : ''}">
          <div class="adm-hero__left">
            <span class="adm-hero__icon">${adminIcon(selected === 'orders' ? 'scooter' : (TABS.find((t) => t[0] === selected)?.[2] || 'dashboard'))}</span>
            <div>
              <span class="admin-eyebrow">Espace de gestion</span>
              <h1>${title}</h1>
              <p>${description}</p>
            </div>
          </div>
          <time class="adm-date-pill" datetime="${today.toISOString().slice(0, 10)}">
            ${adminIcon('orders', 'sm')}
            <span>${dateLabel}</span>
          </time>
        </header>

        <section class="admin-page-content" aria-label="${title}">${body}</section>
      </div>
    </div>
  </div>`, `${title} · Administration`);
  if (selected === 'ai') renderAdminAiRows();
}
const reloadAdmin = () => route();

const SQL_EXAMPLE_SETS = [
  [
    'Quels sont les produits les plus vendus ce mois-ci ?',
    'Quel est le chiffre d’affaires par catégorie ?',
    'Quelles sont les commandes les plus élevées ?',
    'Quel est le stock actuel par article ?',
  ],
  [
    'Quel est le nombre de commandes par statut ?',
    'Quels sont les articles en rupture ou stock faible ?',
    'Quel est le panier moyen des commandes livrées ?',
    'Quels clients ont passé le plus de commandes ?',
  ],
];

function adminTextToSql() {
  const setIdx = Number(state.sqlExampleSet || 0) % SQL_EXAMPLE_SETS.length;
  const examples = SQL_EXAMPLE_SETS[setIdx];
  return `<div class="adm-sql-info-cards">
      <article class="adm-sql-info-card adm-sql-info-card--amber"><span class="adm-sql-info-icon">${adminIcon('bolt', 'sm')}</span><div><strong>Analyse rapide</strong><span>Obtenez des réponses en quelques secondes.</span></div></article>
      <article class="adm-sql-info-card adm-sql-info-card--terracotta"><span class="adm-sql-info-icon">${adminIcon('stock', 'sm')}</span><div><strong>Données réelles</strong><span>Interrogez vos ventes, stocks, articles...</span></div></article>
      <article class="adm-sql-info-card adm-sql-info-card--gold"><span class="adm-sql-info-icon">${adminIcon('database', 'sm')}</span><div><strong>Langage naturel</strong><span>Posez vos questions simplement.</span></div></article>
      <article class="adm-sql-info-card adm-sql-info-card--green"><span class="adm-sql-info-icon">${adminIcon('shield', 'sm')}</span><div><strong>Sécurisé</strong><span>Requêtes en lecture seule (SELECT).</span></div></article>
    </div>

    <div class="adm-sql-workspace">
      <section class="admin-panel adm-sql-ask-card">
        <div class="adm-sql-ask-head">
          <span class="admin-section-kicker">Analyse des ventes</span>
          <h2>Posez une question</h2>
          <p class="adm-sql-security-note">Le modèle génère une requête SQLite en lecture seule. Les résultats sont limités à 100 lignes. Ne saisissez pas de données personnelles.</p>
        </div>
        <form data-form="textToSql" class="adm-sql-form">
          <label for="text-sql-question">Question métier</label>
          <textarea id="text-sql-question" name="question" minlength="5" maxlength="500" rows="4" required placeholder="Quels sont les produits les plus vendus ce mois-ci ?"></textarea>
          <button class="adm-sql-submit-btn" id="sql-submit-btn" type="submit">${adminIcon('play', 'sm')}<span class="adm-sql-submit-label">Générer la requête et afficher les résultats</span></button>
        </form>
        <div id="text-sql-error" aria-live="polite"></div>
      </section>

      <aside class="admin-panel adm-sql-examples-card" aria-label="Exemples de questions">
        <div class="adm-sql-examples-head">
          <div class="adm-sql-examples-title">${adminIcon('bulb', 'sm')}<h2>Exemples de questions</h2></div>
          <button type="button" class="adm-sql-cycle-btn" data-act="sql-cycle-examples" title="Afficher d’autres exemples" aria-label="Afficher d’autres exemples de questions">${adminIcon('refresh', 'sm')}</button>
        </div>
        <div class="adm-sql-examples-list" id="adm-sql-examples-list">
          ${examples.map((q) => `<button type="button" class="adm-sql-example-btn" data-act="sql-example" data-question="${esc(q)}">${adminIcon('search', 'sm')}<span>${esc(q)}</span></button>`).join('')}
        </div>
      </aside>
    </div>

    <div id="text-sql-results" aria-live="polite">
      <section class="admin-panel adm-sql-results-card adm-sql-results-empty">
        <div class="adm-sql-results-head">
          <div class="adm-sql-results-title">${adminIcon('database', 'sm')}<h2>Résultats de la requête</h2></div>
        </div>
        ${adminEmpty('search', 'Prêt pour votre analyse', 'Saisissez une question métier ou cliquez sur un exemple ci-dessus pour explorer vos données.')}
      </section>
    </div>`;
}

function buildSqlChartHtml(columns, rows) {
  if (!rows.length || !columns.length) return '';
  const numCol = columns.find((col) => rows.some((r) => typeof r[col] === 'number' || (r[col] != null && r[col] !== '' && Number.isFinite(Number(r[col])) && !Number.isNaN(Number(r[col])))));
  if (!numCol) return '';
  const lblCol = columns.find((col) => col !== numCol) || numCol;
  const items = rows.slice(0, 8).map((r) => ({
    label: r[lblCol] == null ? '—' : String(r[lblCol]),
    value: Number(r[numCol]) || 0,
  }));
  const maxVal = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return `<div class="adm-sql-chart-box">
    <div class="adm-sql-chart-head">${adminIcon('stock', 'sm')}<h3>${esc(numCol)} par ${esc(lblCol)}</h3></div>
    <ul class="adm-sql-bars">
      ${items.map((it, idx) => {
        const w = Math.max(4, Math.round((Math.abs(it.value) / maxVal) * 100));
        return `<li>
          <span class="adm-sql-bar-lbl" title="${esc(it.label)}">${esc(it.label)}</span>
          <div class="adm-sql-bar-track"><span class="adm-sql-bar-fill tone-${idx % 4}" style="width:${w}%"></span></div>
          <strong class="adm-sql-bar-val">${it.value.toLocaleString('fr-FR')}</strong>
        </li>`;
      }).join('')}
    </ul>
  </div>`;
}

function renderTextSqlResult(target, data, elapsedMs = null) {
  state.lastSqlResult = { ...data, elapsedMs };
  state.sqlActiveTab = state.sqlActiveTab || 'table';
  const columns = Array.isArray(data.columns) ? data.columns : [];
  const rows = Array.isArray(data.rows) ? data.rows : [];
  const activeTab = state.sqlActiveTab;
  const elapsedBadge = elapsedMs != null
    ? `<span class="adm-sql-status-pill">${adminIcon('available', 'sm')}<span>Requête exécutée en ${(elapsedMs / 1000).toFixed(2).replace('.', ',')} s</span></span>`
    : `<span class="adm-sql-status-pill">${adminIcon('available', 'sm')}<span>${data.rowCount} ligne(s) · ${esc(data.provider)}</span></span>`;

  const tableHtml = rows.length
    ? `<div class="table-wrap adm-sql-table-wrap"><table class="admin-table adm-sql-table"><thead><tr>${columns.map((column) => `<th>${esc(column)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map((column) => `<td>${esc(row[column] == null ? '—' : String(row[column]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : adminEmpty('search', 'Aucun résultat trouvé pour cette question.', 'Essayez de reformuler votre question ou d’élargir la période.');

  const chartHtml = buildSqlChartHtml(columns, rows);
  const showSidePreview = activeTab === 'table' && rows.length > 0 && chartHtml && columns.length <= 4;

  const bodyHtml = activeTab === 'table'
    ? (showSidePreview ? `<div class="adm-sql-split">${tableHtml}${chartHtml}</div>` : tableHtml)
    : activeTab === 'chart'
      ? (chartHtml || adminEmpty('stock', 'Graphique non disponible', 'Les résultats retournés ne contiennent pas de colonne numérique exploitable pour un graphique.'))
      : `<div class="adm-sql-code-wrap"><pre><code>${esc(data.generatedSql || '')}</code></pre></div>`;

  target.innerHTML = `<section class="admin-panel adm-sql-results-card">
    <div class="adm-sql-results-head">
      <div class="adm-sql-results-title">${adminIcon('database', 'sm')}<div><h2>Résultats de la requête</h2><span class="muted small">${data.rowCount} ligne(s) · Fournisseur : ${esc(data.provider)}</span></div></div>
      <div class="adm-sql-results-actions">
        ${elapsedBadge}
        <button type="button" class="adm-sql-tool-btn" data-act="sql-export" ${rows.length ? '' : 'disabled'}>${adminIcon('download', 'sm')}<span>Exporter</span></button>
        <button type="button" class="adm-sql-tool-btn adm-sql-tool-btn--icon" data-act="sql-copy" title="Copier" aria-label="Copier les résultats ou le SQL">${adminIcon('copy', 'sm')}</button>
      </div>
    </div>
    <div class="adm-sql-tabs" role="tablist" aria-label="Vues des résultats SQL">
      <button type="button" class="adm-sql-tab ${activeTab === 'table' ? 'is-active' : ''}" data-act="sql-tab" data-tab="table" role="tab" aria-selected="${activeTab === 'table'}">${adminIcon('categories', 'sm')}<span>Tableau</span></button>
      <button type="button" class="adm-sql-tab ${activeTab === 'chart' ? 'is-active' : ''}" data-act="sql-tab" data-tab="chart" role="tab" aria-selected="${activeTab === 'chart'}">${adminIcon('stock', 'sm')}<span>Graphique</span></button>
      <button type="button" class="adm-sql-tab ${activeTab === 'sql' ? 'is-active' : ''}" data-act="sql-tab" data-tab="sql" role="tab" aria-selected="${activeTab === 'sql'}">${adminIcon('code', 'sm')}<span>Requête SQL</span></button>
    </div>
    <div class="adm-sql-tab-body">${bodyHtml}</div>
  </section>`;
}
const badges = (i) => `${i.vegetarian ? '<span class="badge badge-success">Végé</span>' : ''}${i.spicy ? '<span class="badge badge-warning">Épicé</span>' : ''}`;

async function adminDashboard() {
  const [s, allItems] = await Promise.all([
    api('GET', '/admin/stats'),
    api('GET', '/items').catch(() => []),
  ]);
  const itemMap = new Map((allItems || []).map((it) => [String(it.name || '').trim().toLowerCase(), it]));
  const statusMap = new Map((s.by_status || []).map((x) => [x.status, Number(x.n) || 0]));
  state.adminPendingCount = statusMap.get('pending') || 0;

  const primaryKpis = [
    adminKpi('Chiffre d’affaires', money(s.revenue), 'revenue', 'terracotta'),
    adminKpi('Commandes', s.orders, 'orders', 'blue'),
    adminKpi('Aujourd’hui', money(s.today.revenue), 'today', 'gold', `${s.today.orders} commande(s)`),
    adminKpi('Panier moyen', money(s.average_basket), 'basket', 'orange'),
    adminKpi('Clients', s.customers, 'customers', 'purple'),
  ].join('');

  const rawMax = Math.max(1, ...s.last7.map((d) => Number(d.revenue) || 0));
  const maxStep = Math.ceil((rawMax / 100) / 20) * 20 || 20;
  const maxVal = maxStep * 100;
  const ticks = [4, 3, 2, 1, 0].map((i) => Math.round((maxStep / 4) * i));

  const bars = s.last7.length ? `<div class="adm-chart-wrap">
    <div class="adm-chart-yaxis" aria-hidden="true">${ticks.map((t) => `<span>${t}</span>`).join('')}</div>
    <div class="adm-chart" role="img" aria-label="Chiffre d’affaires des sept derniers jours">
      ${s.last7.map((d) => {
        const rev = Number(d.revenue) || 0;
        const height = Math.max(rev ? 6 : 0, Math.round((rev / maxVal) * 100));
        const shortNum = (rev / 100).toFixed(2).replace('.', ',');
        const [yy, mm, dd] = String(d.day || '').split('-');
        const label = dd && mm ? `${dd}-${mm}` : esc(String(d.day || '').slice(5));
        const fullDate = dd && mm && yy ? `${dd}/${mm}/${yy}` : esc(d.day);
        return `<div class="adm-chart__col" tabindex="0" aria-label="${fullDate} : ${money(rev)}">
          <span class="adm-chart__tooltip" role="tooltip">${fullDate} · <strong>${money(rev)}</strong></span>
          <span class="adm-chart__val">${shortNum}</span>
          <div class="adm-chart__track"><span class="adm-chart__bar" style="--bar-height:${height}%"></span></div>
          <span class="adm-chart__lbl">${label}</span>
        </div>`;
      }).join('')}
    </div>
  </div>` : adminEmpty('revenue', 'Pas encore de ventes', 'Les ventes des sept derniers jours apparaîtront ici.');

  const topItems = s.top_items.length ? `<div class="table-wrap adm-top-table-wrap"><table class="adm-top-table"><thead><tr><th>Article</th><th class="right">Quantité</th><th class="right">Chiffre d’affaires</th></tr></thead><tbody>${s.top_items.map((item) => {
    const matched = itemMap.get(String(item.label || '').trim().toLowerCase());
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(item.emoji || '🍽️')}</span>`;
    return `<tr><td><div class="adm-top-item"><span class="adm-top-thumb">${thumb}</span><strong>${esc(item.label)}</strong></div></td><td class="numeric-cell">${item.qty}</td><td class="numeric-cell adm-top-rev">${money(item.revenue)}</td></tr>`;
  }).join('')}</tbody></table></div>` : adminEmpty('items', 'Aucune commande', 'Les articles les plus commandés s’afficheront ici.');

  const doneCount = statusMap.get('delivered') || 0;
  const inProgressCount = (statusMap.get('confirmed') || 0) + (statusMap.get('preparing') || 0) + (statusMap.get('ready') || 0) + (statusMap.get('out_for_delivery') || 0);
  const pendingCount = statusMap.get('pending') || 0;
  const cancelledCount = statusMap.get('cancelled') || 0;

  const statusPills = [
    { key: 'done', label: 'Terminée', count: doneCount, icon: 'available' },
    { key: 'progress', label: 'En cours', count: inProgressCount, icon: 'today' },
    { key: 'pending', label: 'En attente', count: pendingCount, icon: 'hourglass' },
    { key: 'cancelled', label: 'Annulée', count: cancelledCount, icon: 'cancelled' },
  ].map((st) => `<div class="adm-status-pill adm-status-pill--${st.key}">
    <span class="adm-status-pill__icon">${adminIcon(st.icon, 'sm')}</span>
    <span class="adm-status-pill__label">${st.label}</span>
    <strong class="adm-status-pill__count">${st.count}</strong>
  </div>`).join('');

  const restock = s.stock.restock_items.length ? `<section class="admin-panel adm-restock-panel">
    <div class="admin-panel__heading"><div><span class="admin-section-kicker">À surveiller</span><h2>Réapprovisionnement</h2></div>${adminIcon('stock')}</div>
    <div class="table-wrap"><table><thead><tr><th>Article</th><th>Stock disponible</th><th>Seuil</th><th>État</th></tr></thead><tbody>${s.stock.restock_items.map((i) => `<tr><td><strong>${esc(i.name)}</strong></td><td class="numeric-cell">${i.stock_available}</td><td class="numeric-cell">${i.low_stock_threshold}</td><td><span class="badge ${i.stock_status === 'out' ? 'badge-danger' : 'badge-warning'}">${i.stock_status === 'out' ? 'Rupture' : 'Stock faible'}</span></td></tr>`).join('')}</tbody></table></div>
  </section>` : '';

  const secondaryStrip = `<div class="adm-secondary-strip">
    <span><strong>${s.rating.count ? `★ ${esc(s.rating.average)}` : '—'}</strong> Note moyenne (${s.rating.count} avis)</span>
    <span><strong>${s.stock.available_items}</strong> Articles disponibles</span>
    <span><strong>${s.stock.low_stock}</strong> Stock faible</span>
    <span><strong>${s.stock.out_of_stock}</strong> En rupture</span>
    <span><strong>${s.stock.total_quantity}</strong> Quantité en stock</span>
  </div>`;

  return `<div class="adm-kpis-primary">${primaryKpis}</div>
    <div class="adm-dashboard-grid">
      <section class="admin-panel adm-panel-card">
        <div class="adm-card-head"><span class="adm-card-head__icon">${adminIcon('revenue', 'sm')}</span><h2>Ventes des 7 derniers jours</h2></div>
        ${bars}
      </section>
      <section class="admin-panel adm-panel-card">
        <div class="adm-card-head"><span class="adm-card-head__icon adm-card-head__icon--gold">${adminIcon('trophy', 'sm')}</span><h2>Articles les plus commandés</h2></div>
        ${topItems}
      </section>
    </div>
    <section class="admin-panel adm-status-panel">
      <div class="adm-status-panel__content">
        <div class="adm-status-panel__head">
          <span class="adm-status-panel__icon">${adminIcon('layers', 'sm')}</span>
          <div>
            <span class="admin-section-kicker">Suivi opérationnel</span>
            <h2>Commandes par statut</h2>
          </div>
        </div>
        <div class="adm-status-pills">${statusPills}</div>
      </div>
      <svg class="adm-status-deco" viewBox="0 0 180 120" aria-hidden="true">
        <rect x="34" y="14" width="66" height="84" rx="10" class="deco-stroke"/>
        <path d="M52 14h30v8a4 4 0 0 1-4 4H56a4 4 0 0 1-4-4v-8Z" class="deco-stroke"/>
        <path d="M48 40l5 5 9-9M68 42h20M48 60l5 5 9-9M68 62h20M48 80l5 5 9-9M68 82h20" class="deco-stroke"/>
        <path d="M92 98a38 38 0 0 1 76 0Z" class="deco-fill"/>
        <path d="M84 102h92M126 58a4 4 0 0 1 8 0" class="deco-stroke"/>
        <path d="M22 96c-6-10-14-14-18-24M22 96c4-12 2-22 10-30" class="deco-leaf"/>
      </svg>
    </section>
    ${restock}
    ${secondaryStrip}`;
}

function statusLabel(status) { return STATUS[status] || status || 'Inconnu'; }
function paymentBadge(status) {
  const tone = status === 'paid' ? 'badge-success' : status === 'refunded' ? 'badge-info' : status === 'cancelled' ? 'badge-danger' : 'badge-warning';
  return `<span class="badge ${tone}">${esc(PAY[status] || status || 'Inconnu')}</span>`;
}
function statusActionClass(next) {
  if (next === 'cancelled') return 'btn-delete';
  if (next === 'confirmed' || next === 'delivered') return 'btn-confirm';
  return 'btn-view';
}

function filterAdminOrdersList(orders, status, query) {
  const q = String(query || '').trim().toLowerCase();
  return orders.filter((order) => {
    if (status === 'in_progress') {
      if (!['confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(order.status)) return false;
    } else if (status && order.status !== status) {
      return false;
    }
    if (!q) return true;
    const idStr = `#${order.id}`;
    const name = String(order.customer_name || '').toLowerCase();
    const content = String(orderSummary(order) || '').toLowerCase();
    return idStr.includes(q) || String(order.id).includes(q) || name.includes(q) || content.includes(q);
  });
}

function renderAdminOrdersContent() {
  const slot = $('#adm-orders-slot');
  if (!slot) return;
  const allOrders = state.adminOrdersCache || [];
  const itemMap = state.adminItemsMap || new Map();
  const status = state.adminStatus || '';
  const query = state.adminOrdersQuery || '';
  const filtered = filterAdminOrdersList(allOrders, status, query);
  const pageSize = 6;
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Number(state.adminOrdersPage || 1)), totalPages);
  state.adminOrdersPage = page;
  const startIdx = (page - 1) * pageSize;
  const visible = filtered.slice(startIdx, startIdx + pageSize);

  const statusTone = (st) => {
    if (st === 'delivered') return ['done', 'available'];
    if (st === 'cancelled') return ['cancelled', 'cancelled'];
    if (st === 'pending') return ['pending', 'hourglass'];
    return ['progress', 'today'];
  };

  const rowsHtml = visible.map((order) => {
    const firstLine = (order.lines || [])[0];
    const matched = firstLine ? (itemMap.get(Number(firstLine.item_id)) || itemMap.get(String(firstLine.label || '').trim().toLowerCase())) : null;
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(firstLine?.emoji || '🍽️')}</span>`;
    const [stTone, stIcon] = statusTone(order.status);
    const stText = ['confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(order.status) && STATUS[order.status]
      ? STATUS[order.status]
      : statusLabel(order.status);
    const actionsHtml = (NEXT[order.status] || [])
      .filter((next) => !(next === 'out_for_delivery' && order.order_type !== 'delivery'))
      .map((next) => `<button type="button" class="btn small ${statusActionClass(next)}" data-act="status" data-id="${order.id}" data-to="${next}">${esc(NEXT_LABEL[next])}</button>`)
      .join('');
    return `<tr>
      <td><a class="order-reference" href="#" data-act="admin-order" data-id="${order.id}">#${order.id}</a><time class="adm-order-time" datetime="${esc(order.created_at)}">${fmtDate(order.created_at)}</time></td>
      <td><div class="adm-order-client">${adminIcon('user', 'sm')}<strong>${esc(order.customer_name)}</strong></div></td>
      <td><div class="adm-order-content"><span class="adm-order-thumb">${thumb}</span><span class="adm-order-items">${esc(orderSummary(order))}</span></div></td>
      <td><span class="adm-reception-pill">${adminIcon(order.order_type === 'delivery' ? 'scooter' : 'bag', 'sm')}<span>${order.order_type === 'delivery' ? 'Livraison' : 'À emporter'}</span></span></td>
      <td class="numeric-cell"><strong class="adm-order-total">${money(order.total)}</strong></td>
      <td><div class="adm-pay-cell"><span class="adm-pay-method">${order.payment_method === 'card' ? 'Carte' : 'Espèces'}</span>${paymentBadge(order.payment_status)}</div></td>
      <td><span class="adm-status-badge adm-status-badge--${stTone}">${adminIcon(stIcon, 'sm')}<span>${esc(stText)}</span></span></td>
      <td><div class="admin-actions">${actionsHtml}<button type="button" class="adm-details-btn" data-act="admin-order" data-id="${order.id}">${adminIcon('eye', 'sm')}<span>Détails</span></button></div></td>
    </tr>`;
  }).join('');

  const emptyMsg = !allOrders.length
    ? adminEmpty('orders', 'Aucune commande disponible.', 'Les nouvelles commandes apparaîtront ici.')
    : adminEmpty('orders', 'Aucune commande ne correspond à votre recherche.', 'Essayez un autre statut ou terme de recherche.');

  const tableHtml = visible.length ? `<div class="table-wrap"><table class="admin-table adm-orders-table"><thead><tr><th>Commande</th><th>Client</th><th>Contenu</th><th>Réception</th><th class="right">Total</th><th>Paiement</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>` : emptyMsg;

  const from = total ? startIdx + 1 : 0;
  const to = startIdx + visible.length;
  const pageButtons = Array.from({ length: totalPages }, (_, idx) => idx + 1)
    .map((n) => `<button type="button" class="adm-page-btn ${n === page ? 'is-active' : ''}" data-act="admin-orders-page" data-page="${n}" aria-current="${n === page ? 'page' : 'false'}">${n}</button>`)
    .join('');

  const paginationHtml = total ? `<div class="adm-pagination">
    <span class="adm-pagination__info">Affichage de ${from} à ${to} sur ${total} commande${total > 1 ? 's' : ''}</span>
    <div class="adm-pagination__controls">
      <button type="button" class="adm-page-btn" data-act="admin-orders-page" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Page précédente">‹</button>
      ${pageButtons}
      <button type="button" class="adm-page-btn" data-act="admin-orders-page" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Page suivante">›</button>
    </div>
  </div>` : '';

  slot.innerHTML = `<section class="admin-panel adm-orders-panel">${tableHtml}${paginationHtml}</section>`;
}

async function adminOrders() {
  const [orders, allItems] = await Promise.all([
    api('GET', '/admin/orders'),
    api('GET', '/items').catch(() => []),
  ]);
  state.adminOrdersCache = orders || [];
  const itemMap = new Map();
  (allItems || []).forEach((it) => {
    itemMap.set(Number(it.id), it);
    itemMap.set(String(it.name || '').trim().toLowerCase(), it);
  });
  state.adminItemsMap = itemMap;

  const totalCount = state.adminOrdersCache.length;
  const doneCount = state.adminOrdersCache.filter((o) => o.status === 'delivered').length;
  const progressCount = state.adminOrdersCache.filter((o) => ['confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(o.status)).length;
  const pendingCount = state.adminOrdersCache.filter((o) => o.status === 'pending').length;
  const cancelledCount = state.adminOrdersCache.filter((o) => o.status === 'cancelled').length;
  state.adminPendingCount = pendingCount;

  const kpis = [
    adminKpi('Commandes totales', totalCount, 'orders', 'terracotta'),
    adminKpi('Terminées', doneCount, 'available', 'green'),
    adminKpi('En cours', progressCount, 'today', 'blue'),
    adminKpi('En attente', pendingCount, 'hourglass', 'orange'),
    adminKpi('Annulée', cancelledCount, 'cancelled', 'red'),
  ].join('');

  const status = state.adminStatus || '';
  const query = state.adminOrdersQuery || '';
  const filterBar = `<div class="adm-orders-toolbar">
    <div class="adm-orders-filter">
      <label for="ost">Filtrer par statut</label>
      <select id="ost" data-act="admin-filter">
        <option value="">Tous les statuts</option>
        <option value="pending" ${status === 'pending' ? 'selected' : ''}>En attente</option>
        <option value="in_progress" ${status === 'in_progress' ? 'selected' : ''}>En cours</option>
        <option value="delivered" ${status === 'delivered' ? 'selected' : ''}>Terminée</option>
        <option value="cancelled" ${status === 'cancelled' ? 'selected' : ''}>Annulée</option>
      </select>
    </div>
    <div class="adm-orders-search">
      <span class="adm-orders-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
      <input id="admin-orders-search" type="search" value="${esc(query)}" placeholder="Rechercher une commande, un client..." aria-label="Rechercher une commande ou un client">
    </div>
  </div>`;

  setTimeout(() => renderAdminOrdersContent(), 0);
  return `<div class="adm-kpis-primary adm-orders-kpis">${kpis}</div>${filterBar}<div id="adm-orders-slot"></div>`;
}

function renderAdminStockTable() {
  const slot = $('#adm-stock-table-slot');
  if (!slot) return;
  const all = state.adminStockCache || [];
  const itemMap = state.adminStockItemsMap || new Map();
  const drafts = state.adminStockDrafts || (state.adminStockDrafts = new Map());
  const q = String(state.adminStockQuery || '').trim().toLowerCase();
  const filter = state.adminStockFilter || 'all';

  const filtered = all.filter((item) => {
    if (filter !== 'all' && item.stock_status !== filter) return false;
    if (q && !String(item.name || '').toLowerCase().includes(q)) return false;
    return true;
  });

  if (!all.length) {
    slot.innerHTML = adminEmpty('stock', 'Aucun article disponible.', 'Les articles disposant d’un stock apparaîtront ici.');
    return;
  }
  if (!filtered.length) {
    slot.innerHTML = adminEmpty('search', 'Aucun article ne correspond à votre recherche.', 'Essayez un autre nom ou filtre de stock.');
    return;
  }

  const stockRows = filtered.map((item) => {
    const draft = drafts.get(item.item_id);
    const qtyVal = draft?.quantity ?? item.quantity;
    const threshVal = draft?.low_stock_threshold ?? item.low_stock_threshold;
    const isDirty = Boolean(draft && (String(qtyVal) !== String(item.quantity) || String(threshVal) !== String(item.low_stock_threshold)));
    const ratio = item.quantity > 0 ? Math.max(0, Math.min(100, Math.round((item.available / item.quantity) * 100))) : 0;
    const stockTone = item.stock_status === 'out' ? 'is-out' : item.stock_status === 'low' ? 'is-low' : 'is-ok';
    const label = item.stock_status === 'out' ? 'En rupture' : item.stock_status === 'low' ? 'Stock faible' : 'Normal';
    const matched = itemMap.get(Number(item.item_id)) || itemMap.get(String(item.name || '').trim().toLowerCase());
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(matched?.emoji || '🍽️')}</span>`;
    return `<tr class="${isDirty ? 'is-dirty' : ''}">
      <td><div class="adm-stock-item"><span class="adm-stock-thumb">${thumb}</span><div class="adm-stock-item__copy"><strong>${esc(item.name)}</strong>${item.manually_available ? '' : '<span class="badge badge-neutral">Désactivé manuellement</span>'}</div></div></td>
      <td><input class="stock-input ${draft?.quantity !== undefined && String(draft.quantity) !== String(item.quantity) ? 'is-dirty' : ''}" type="number" min="${item.reserved}" value="${esc(qtyVal)}" data-stock-qty="${item.item_id}" aria-label="Stock physique ${esc(item.name)}"></td>
      <td class="numeric-cell adm-stock-reserved">${item.reserved}</td>
      <td><div class="stock-available"><strong>${item.available}</strong><span class="stock-meter ${stockTone}" role="progressbar" aria-label="Stock disponible ${esc(item.name)} par rapport au stock physique" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${ratio}"><i style="--stock-level:${ratio}%"></i></span></div></td>
      <td><input class="stock-input stock-input--threshold ${draft?.low_stock_threshold !== undefined && String(draft.low_stock_threshold) !== String(item.low_stock_threshold) ? 'is-dirty' : ''}" type="number" min="0" value="${esc(threshVal)}" data-stock-threshold="${item.item_id}" aria-label="Seuil de stock faible ${esc(item.name)}"></td>
      <td><span class="adm-stock-badge ${stockTone}">${label}</span></td>
      <td><button type="button" class="adm-stock-save-btn" data-act="stock-save" data-id="${item.item_id}">${adminIcon('available', 'sm')}<span>Enregistrer</span></button></td>
    </tr>`;
  }).join('');

  slot.innerHTML = `<div class="table-wrap"><table class="admin-table adm-stock-table"><thead><tr><th>Article</th><th>Physique</th><th>Réservé</th><th>Disponible</th><th>Seuil faible</th><th>État</th><th>Actions</th></tr></thead><tbody>${stockRows}</tbody></table></div>`;
}

async function adminStock() {
  const [items, movements, allItems] = await Promise.all([
    api('GET', '/admin/stock'),
    api('GET', '/admin/stock/movements'),
    api('GET', '/items').catch(() => []),
  ]);
  state.adminStockCache = items || [];
  const itemMap = new Map();
  (allItems || []).forEach((it) => {
    itemMap.set(Number(it.id), it);
    itemMap.set(String(it.name || '').trim().toLowerCase(), it);
  });
  state.adminStockItemsMap = itemMap;

  const counts = {
    available: state.adminStockCache.filter((item) => item.stock_status === 'ok').length,
    low: state.adminStockCache.filter((item) => item.stock_status === 'low').length,
    out: state.adminStockCache.filter((item) => item.stock_status === 'out').length,
  };

  const stockSummary = `<div class="adm-stock-cards">
    <article class="adm-stock-card adm-stock-card--ok">
      <span class="adm-stock-card__icon">${adminIcon('layers', 'sm')}</span>
      <span class="adm-stock-card__dot" aria-hidden="true"></span>
      <span class="adm-stock-card__label">Normal</span>
      <strong class="adm-stock-card__val">${counts.available}</strong>
    </article>
    <article class="adm-stock-card adm-stock-card--low">
      <span class="adm-stock-card__icon">${adminIcon('alert', 'sm')}</span>
      <span class="adm-stock-card__dot" aria-hidden="true"></span>
      <span class="adm-stock-card__label">Stock faible</span>
      <strong class="adm-stock-card__val">${counts.low}</strong>
    </article>
    <article class="adm-stock-card adm-stock-card--out">
      <span class="adm-stock-card__icon">${adminIcon('cancelled', 'sm')}</span>
      <span class="adm-stock-card__dot" aria-hidden="true"></span>
      <span class="adm-stock-card__label">En rupture</span>
      <strong class="adm-stock-card__val">${counts.out}</strong>
    </article>
  </div>`;

  const filterVal = state.adminStockFilter || 'all';
  const queryVal = state.adminStockQuery || '';

  const movementsTable = movements.length ? `<div class="table-wrap"><table class="admin-table adm-movements-table"><thead><tr><th>Date</th><th>Article</th><th>Mouvement</th><th>Quantité</th><th>Commande</th><th>Note</th></tr></thead><tbody>
    ${movements.map((movement) => `<tr>
      <td><time datetime="${esc(movement.created_at)}">${fmtDate(movement.created_at)}</time></td>
      <td><strong>${esc(movement.item_name || 'Article supprimé')}</strong></td>
      <td><span class="adm-movement-type">${esc(movement.type)}</span></td>
      <td><span class="adm-movement-qty ${movement.quantity > 0 ? 'is-positive' : 'is-negative'}">${movement.quantity > 0 ? '+' : ''}${movement.quantity}</span></td>
      <td>${movement.order_id ? `<span class="adm-movement-order">#${movement.order_id}</span>` : '—'}</td>
      <td>${esc(movement.note || '—')}</td>
    </tr>`).join('')}
  </tbody></table></div>` : adminEmpty('stock', 'Aucun mouvement de stock enregistré.', 'Les ajustements et mouvements de stock apparaîtront ici.');

  setTimeout(() => renderAdminStockTable(), 0);

  return `${stockSummary}
    <section class="admin-panel adm-stock-panel">
      <div class="adm-stock-head">
        <div>
          <span class="admin-section-kicker">Inventaire actuel</span>
          <h2>Quantités par article</h2>
        </div>
        <div class="adm-stock-controls">
          <div class="adm-stock-search">
            <span class="adm-stock-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
            <input id="admin-stock-search" type="search" value="${esc(queryVal)}" placeholder="Rechercher un article..." aria-label="Rechercher un article en stock">
          </div>
          <select id="admin-stock-filter" data-act="stock-filter" aria-label="Filtrer par état de stock">
            <option value="all" ${filterVal === 'all' ? 'selected' : ''}>Filtrer : Tous</option>
            <option value="ok" ${filterVal === 'ok' ? 'selected' : ''}>Normal</option>
            <option value="low" ${filterVal === 'low' ? 'selected' : ''}>Stock faible</option>
            <option value="out" ${filterVal === 'out' ? 'selected' : ''}>En rupture</option>
          </select>
          <span class="adm-stock-head__icon" aria-hidden="true">${adminIcon('stock', 'sm')}</span>
        </div>
      </div>
      <div id="adm-stock-table-slot"></div>
    </section>
    <section class="admin-panel adm-movements-panel">
      <div class="adm-stock-head">
        <div>
          <span class="admin-section-kicker">Journal d’inventaire</span>
          <h2>Mouvements récents</h2>
        </div>
        <span class="adm-stock-head__icon" aria-hidden="true">${adminIcon('orders', 'sm')}</span>
      </div>
      ${movementsTable}
    </section>`;
}

async function adminSupply() {
  const [items, orders, allItems] = await Promise.all([
    api('GET', '/admin/supply'),
    api('GET', '/admin/supplier-orders'),
    api('GET', '/items').catch(() => []),
  ]);
  const itemMap = new Map();
  (allItems || []).forEach((it) => {
    itemMap.set(Number(it.id), it);
    itemMap.set(String(it.name || '').trim().toLowerCase(), it);
  });

  const settings = items.map((item) => {
    const matched = itemMap.get(Number(item.item_id)) || itemMap.get(String(item.name || '').trim().toLowerCase());
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="${esc(item.name)}" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(matched?.emoji || '🍽️')}</span>`;
    const promoClass = item.is_promotion === 1 ? 'is-yes' : item.is_promotion === 0 ? 'is-no' : 'is-unset';
    return `<form class="adm-supply-card" data-form="supplySettings">
      <input type="hidden" name="item_id" value="${item.item_id}">
      <div class="adm-supply-info">
        <div class="adm-supply-thumb">${thumb}</div>
        <div class="adm-supply-copy">
          <strong>${esc(item.name)}</strong>
          <span class="adm-supply-expected">${adminIcon('items', 'sm')}<span>${item.incoming_quantity} unité(s) attendue(s)${item.next_expected_at ? ` · prochaine réception ${esc(item.next_expected_at)}` : ''}</span></span>
        </div>
      </div>
      <label class="adm-supply-field">
        <span>Délai habituel (jours)</span>
        <div class="adm-supply-input-wrap">
          <span class="adm-supply-field-icon" aria-hidden="true">${adminIcon('calendar', 'sm')}</span>
          <input type="number" name="lead_time_days" min="1" max="365" value="${item.lead_time_days ?? ''}" placeholder="Non renseigné">
        </div>
      </label>
      <label class="adm-supply-field">
        <span>Promotion</span>
        <div class="adm-supply-select-wrap ${promoClass}">
          <span class="adm-supply-field-icon adm-supply-promo-icon" aria-hidden="true">${adminIcon('promos', 'sm')}</span>
          <select name="is_promotion">
            <option value="" ${item.is_promotion == null ? 'selected' : ''}>Non renseignée</option>
            <option value="1" ${item.is_promotion === 1 ? 'selected' : ''}>Oui</option>
            <option value="0" ${item.is_promotion === 0 ? 'selected' : ''}>Non</option>
          </select>
        </div>
      </label>
      <button class="adm-supply-save-btn" type="submit">${adminIcon('save', 'sm')}<span class="adm-supply-save-label">Enregistrer</span></button>
    </form>`;
  }).join('');

  const orderRows = orders.length ? orders.map((order) => `<tr><td><strong>${esc(order.item_name)}</strong></td><td>${order.quantity}</td><td>${order.expected_at ? esc(order.expected_at) : 'Non renseignée'}</td><td><span class="badge ${order.status === 'ordered' ? 'badge-warning' : order.status === 'received' ? 'badge-success' : 'badge-neutral'}">${order.status === 'ordered' ? 'En attente' : order.status === 'received' ? 'Reçue' : 'Annulée'}</span></td><td>${order.status === 'ordered' ? `<div class="admin-actions"><button class="btn small btn-confirm" data-act="supplier-receive" data-id="${order.id}">Réceptionner</button><button class="btn small btn-delete" data-act="supplier-cancel" data-id="${order.id}">Annuler</button></div>` : order.received_at ? esc(order.received_at.slice(0, 10)) : '—'}</td></tr>`).join('') : '<tr><td colspan="5">Aucune commande fournisseur.</td></tr>';
  const itemOptions = items.map((item) => `<option value="${item.item_id}">${esc(item.name)}</option>`).join('');

  return `<section class="admin-panel adm-supply-panel">
      <div class="adm-supply-head">
        <div>
          <span class="admin-section-kicker">Paramètres par article</span>
          <h2>Délai et promotion</h2>
          <p class="adm-supply-sub">Les champs laissés vides restent non renseignés. Les quantités attendues ne sont pas incluses dans le stock disponible.</p>
        </div>
        <span class="adm-stock-head__icon" aria-hidden="true">${adminIcon('stock', 'sm')}</span>
      </div>
      <div class="adm-supply-list">${settings || adminEmpty('items', 'Aucun article disponible.', 'Ajoutez des articles pour renseigner leur approvisionnement.')}</div>
    </section>
    <section class="admin-panel adm-supply-subpanel">
      <div class="admin-panel__heading"><div><span class="admin-section-kicker">Nouvelle commande</span><h2>Réception fournisseur attendue</h2></div>${adminIcon('orders')}</div>
      <form class="supply-order-form" data-form="supplierOrder"><label>Article<select name="item_id" required>${itemOptions}</select></label><label>Quantité attendue<input type="number" name="quantity" min="1" max="1000000" required></label><label>Date prévue<input type="date" name="expected_at"></label><button class="btn" type="submit" ${items.length ? '' : 'disabled'}>Enregistrer la commande</button></form>
    </section>
    <section class="admin-panel admin-panel--flush adm-supply-subpanel">
      <div class="admin-panel__heading admin-panel__heading--padded"><div><span class="admin-section-kicker">Suivi fournisseur</span><h2>Commandes et réceptions</h2></div>${adminIcon('orders')}</div>
      <div class="table-wrap"><table class="admin-table"><thead><tr><th>Article</th><th>Quantité</th><th>Date prévue</th><th>État</th><th>Action / réception</th></tr></thead><tbody>${orderRows}</tbody></table></div>
    </section>
    <p class="supply-season-note">Saison du modèle : convention de l’hémisphère Nord, dérivée de la date (hiver déc.–fév., printemps mars–mai, été juin–août, automne sept.–nov.). Elle n’est pas enregistrée ni modifiable par article.</p>`;
}

function renderAdminAiRows() {
  const slot = $('#admin-ai-prediction-rows');
  if (!slot || !state.aiAnalysis) return;
  const itemMap = state.aiItemsMap || new Map();
  const horizon = Number(state.aiAnalysis.forecast_horizon_days || 7);
  let rows = [...state.aiAnalysis.predictions];
  if (state.aiRiskFilter !== 'all') {
    const riskClass = state.aiRiskFilter === 'high' ? 1 : 0;
    rows = rows.filter((item) => item.risk_class === riskClass);
  }
  if (state.aiCategoryFilter && state.aiCategoryFilter !== 'all') {
    rows = rows.filter((item) => item.input.category === state.aiCategoryFilter);
  }
  const q = String(state.aiSearchQuery || '').trim().toLowerCase();
  if (q) {
    rows = rows.filter((item) =>
      String(item.item_name || '').toLowerCase().includes(q)
      || String(item.input.category || '').toLowerCase().includes(q)
    );
  }
  rows.sort((a, b) => {
    if (state.aiSort === 'risk_asc') return a.risk_probability - b.risk_probability || a.item_name.localeCompare(b.item_name, 'fr');
    if (state.aiSort === 'name') return a.item_name.localeCompare(b.item_name, 'fr');
    return b.risk_probability - a.risk_probability || a.item_name.localeCompare(b.item_name, 'fr');
  });
  slot.innerHTML = rows.length ? rows.map((item) => {
    const matched = itemMap.get(Number(item.item_id)) || itemMap.get(String(item.item_name || '').trim().toLowerCase());
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(matched?.emoji || '🍽️')}</span>`;
    const pct = Math.round(item.risk_probability * 1000) / 10;
    const pctText = pct.toFixed(1).replace('.', ',');
    const estDemand = Math.round(item.input.avg_daily_sales * horizon);
    const isHigh = item.risk_class === 1;
    return `<tr>
      <td><div class="adm-ai-item"><span class="adm-ai-thumb">${thumb}</span><strong>${esc(item.item_name)}</strong></div></td>
      <td><span class="adm-ai-cat-pill">${esc(item.input.category)}</span></td>
      <td><div class="adm-ai-demand"><strong>~${estDemand} u.</strong><span>${item.input.avg_daily_sales.toLocaleString('fr-FR')} / jour</span></div></td>
      <td class="numeric-cell"><strong>${item.input.stock_available}</strong></td>
      <td class="numeric-cell">${item.input.lead_time_days} j · <span class="muted">${item.input.incoming_quantity} att.</span></td>
      <td><div class="adm-ai-risk-cell"><span class="adm-ai-risk-badge ${isHigh ? 'is-high' : 'is-low'}">${isHigh ? 'Risque élevé' : 'Risque faible'}</span><span class="adm-ai-prob">${pctText} %</span></div></td>
      <td>${isHigh ? '<a class="adm-ai-action-btn" href="#/admin/supply">Approvisionner →</a>' : '<span class="adm-ai-ok-note">Stock suffisant</span>'}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="7">Aucun article ne correspond à ce filtre.</td></tr>';
}

function buildAiSalesChart(stats) {
  const last7 = stats?.last7 || [];
  if (!last7.length) {
    return adminEmpty('revenue', 'Données de ventes insuffisantes', 'L’évolution des 7 derniers jours apparaîtra dès que des commandes seront enregistrées.');
  }
  const w = 440; const h = 155; const padX = 24; const padY = 18;
  const maxOrders = Math.max(1, ...last7.map((d) => Number(d.orders) || 0));
  const pts = last7.map((d, idx) => {
    const x = last7.length === 1 ? w / 2 : padX + (idx / (last7.length - 1)) * (w - padX * 2);
    const y = h - padY - ((Number(d.orders) || 0) / maxOrders) * (h - padY * 2);
    return { x, y, day: d.day, orders: Number(d.orders) || 0, revenue: Number(d.revenue) || 0 };
  });
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${h - padY} L${pts[0].x.toFixed(1)},${h - padY} Z`;
  return `<div class="adm-ai-svg-wrap">
    <svg class="adm-ai-svg" viewBox="0 0 ${w} ${h + 24}" role="img" aria-label="Évolution des commandes sur 7 jours">
      <defs>
        <linearGradient id="aiAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D66A3D" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#D66A3D" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <line x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" class="ai-grid-line"/>
      <line x1="${padX}" y1="${(h / 2).toFixed(1)}" x2="${w - padX}" y2="${(h / 2).toFixed(1)}" class="ai-grid-line"/>
      <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" class="ai-grid-line"/>
      <path d="${areaPath}" fill="url(#aiAreaGrad)"/>
      <path d="${linePath}" fill="none" stroke="#B94E2E" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map((p) => {
        const [, mm, dd] = String(p.day || '').split('-');
        const lbl = dd && mm ? `${dd}/${mm}` : esc(String(p.day || '').slice(5));
        return `<g class="ai-pt">
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#FFFCF8" stroke="#B94E2E" stroke-width="2.5"><title>${lbl} : ${p.orders} commande(s) · ${money(p.revenue)}</title></circle>
          <text x="${p.x.toFixed(1)}" y="${h + 14}" text-anchor="middle" class="ai-axis-lbl">${lbl}</text>
        </g>`;
      }).join('')}
    </svg>
  </div>`;
}

async function adminAiPredictions() {
  const [data, stats, allItems] = await Promise.all([
    adminAiLoader.open(),
    api('GET', '/admin/stats').catch(() => null),
    api('GET', '/items').catch(() => []),
  ]);
  state.aiAnalysis = data;
  state.aiRiskFilter = 'all';
  state.aiCategoryFilter = 'all';
  state.aiSearchQuery = '';
  state.aiSort = 'risk_desc';

  const itemMap = new Map();
  (allItems || []).forEach((it) => {
    itemMap.set(Number(it.id), it);
    itemMap.set(String(it.name || '').trim().toLowerCase(), it);
  });
  state.aiItemsMap = itemMap;

  const highRiskItems = data.predictions.filter((item) => item.risk_class === 1);
  const highRisk = highRiskItems.length;
  const lowRisk = data.predictions.length - highRisk;
  const analysedAt = fmtDate(data.analyzed_at);

  const kpisHtml = `<div class="adm-ai-kpis-row">
    ${adminKpi('Articles analysés', data.evaluated_count, 'layers', 'gold', `sur ${data.item_count} article(s)`)}
    ${adminKpi('Risque élevé', highRisk, 'alert', 'red', highRisk ? 'Réapprovisionnement conseillé' : 'Aucun article critique')}
    ${adminKpi('Risque faible', lowRisk, 'available', 'green', 'Stock sous contrôle')}
    ${adminKpi('Non évaluables', data.non_evaluable.length, 'stock', 'orange', 'Données incomplètes')}
  </div>`;

  const categories = [...new Set(data.predictions.map((p) => p.input.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const controlsHtml = `<div class="adm-ai-controls">
    <div class="adm-ai-filters-group">
      <label class="adm-ai-select-lbl">Risque
        <select data-act="ai-filter">
          <option value="all">Tous</option>
          <option value="high">Risque élevé</option>
          <option value="low">Risque faible</option>
        </select>
      </label>
      <label class="adm-ai-select-lbl">Catégorie
        <select data-act="ai-cat-filter">
          <option value="all">Toutes les catégories</option>
          ${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
        </select>
      </label>
      <label class="adm-ai-select-lbl">Trier par
        <select data-act="ai-sort">
          <option value="risk_desc">Risque décroissant</option>
          <option value="risk_asc">Risque croissant</option>
          <option value="name">Article</option>
        </select>
      </label>
    </div>
    <div class="adm-ai-actions-group">
      <div class="adm-ai-search">
        <span class="adm-ai-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
        <input id="admin-ai-search" type="search" placeholder="Rechercher un article..." aria-label="Rechercher un article dans les prévisions">
      </div>
      <button type="button" class="adm-ai-refresh-btn" data-act="ai-refresh">
        ${adminIcon('refresh', 'sm')}
        <span>Actualiser les prévisions</span>
      </button>
    </div>
  </div>`;

  const topList = (stats?.top_items?.length ? stats.top_items.slice(0, 4).map((t, idx) => ({
    rank: idx + 1,
    name: t.label,
    sub: `${t.qty} vente(s) · ${money(t.revenue)}`,
    emoji: t.emoji,
  })) : [...data.predictions].sort((a, b) => b.input.avg_daily_sales - a.input.avg_daily_sales).slice(0, 4).map((p, idx) => ({
    rank: idx + 1,
    name: p.item_name,
    sub: `${p.input.avg_daily_sales.toLocaleString('fr-FR')} / jour`,
    emoji: '🍽️',
  })));

  const topProductsHtml = topList.length ? `<ul class="adm-ai-top-list">${topList.map((row) => {
    const matched = itemMap.get(String(row.name || '').trim().toLowerCase());
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(row.emoji || '🍽️')}</span>`;
    return `<li><span class="adm-ai-rank">${row.rank}</span><span class="adm-ai-thumb">${thumb}</span><div class="adm-ai-top-copy"><strong>${esc(row.name)}</strong><span>${row.sub}</span></div></li>`;
  }).join('')}</ul>` : adminEmpty('items', 'Aucune vente', 'Les produits les plus demandés apparaîtront ici.');

  const analyticsGrid = `<div class="adm-ai-analytics-grid">
    <section class="admin-panel adm-ai-card">
      <div class="adm-ai-card__head">${adminIcon('revenue', 'sm')}<h2>Évolution des ventes (7 derniers jours)</h2></div>
      ${buildAiSalesChart(stats)}
    </section>
    <section class="admin-panel adm-ai-card">
      <div class="adm-ai-card__head">${adminIcon('trophy', 'sm')}<h2>Top des produits les plus demandés</h2></div>
      ${topProductsHtml}
    </section>
    <section class="admin-panel adm-ai-card adm-ai-model-card">
      <div class="adm-ai-card__head">${adminIcon('layers', 'sm')}<h2>Paramètres du modèle IA</h2></div>
      <dl class="adm-ai-model-meta">
        <div><dt>Horizon</dt><dd>${data.forecast_horizon_days} jours</dd></div>
        <div><dt>Historique analysé</dt><dd>${data.period_days} jours</dd></div>
        <div><dt>Saison</dt><dd>${esc(data.season)} (Africa/Tunis)</dd></div>
        <div><dt>Dernière analyse</dt><dd>${esc(analysedAt)}</dd></div>
      </dl>
      <p class="adm-ai-model-note">Modèle Random Forest (risque de rupture). Les probabilités sont calculées côté serveur pour chaque article évaluable.</p>
    </section>
  </div>`;

  const alertsList = [];
  highRiskItems.slice(0, 3).forEach((item) => {
    const pct = (item.risk_probability * 100).toFixed(1).replace('.', ',');
    alertsList.push(`<li class="adm-ai-alert is-high">${adminIcon('alert', 'sm')}<div><strong>Risque de rupture : ${esc(item.item_name)}</strong><span>Probabilité ${pct} % · Stock disponible : ${item.input.stock_available}</span></div></li>`);
  });
  if (data.warnings.length) {
    alertsList.push(`<li class="adm-ai-alert is-warn">${adminIcon('alert', 'sm')}<div><strong>Précautions modèle (${data.warnings.length})</strong><span>Valeurs hors plage d’entraînement ou réception explicite.</span></div></li>`);
  }
  if (data.non_evaluable.length) {
    alertsList.push(`<li class="adm-ai-alert is-info">${adminIcon('items', 'sm')}<div><strong>Articles non évaluables (${data.non_evaluable.length})</strong><span>Données de vente ou délai fournisseur manquants.</span></div></li>`);
  }
  if (!alertsList.length) {
    alertsList.push(`<li class="adm-ai-alert is-ok">${adminIcon('available', 'sm')}<div><strong>Situation normale</strong><span>Aucun risque de rupture élevé détecté sur l’horizon de ${data.forecast_horizon_days} jours.</span></div></li>`);
  }

  const recoList = highRiskItems.slice(0, 4).map((item) => {
    const matched = itemMap.get(Number(item.item_id)) || itemMap.get(String(item.item_name || '').trim().toLowerCase());
    const thumb = matched?.image
      ? `<img src="${esc(matched.image)}" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(matched?.emoji || '🍽️')}</span>`;
    const need = Math.max(1, Math.ceil(item.input.avg_daily_sales * data.forecast_horizon_days - item.input.stock_available - item.input.incoming_quantity));
    return `<li>
      <div class="adm-ai-reco-item"><span class="adm-ai-thumb">${thumb}</span><div><strong>${esc(item.item_name)}</strong><span>Stock : ${item.input.stock_available} · Délai : ${item.input.lead_time_days} j</span></div></div>
      <span class="adm-ai-reco-qty">+${need} u. estimées</span>
      <a class="adm-ai-action-btn" href="#/admin/supply">Approvisionner</a>
    </li>`;
  }).join('');

  const insightsGrid = `<div class="adm-ai-insights-grid">
    <section class="admin-panel adm-ai-card">
      <div class="adm-ai-card__head">${adminIcon('alert', 'sm')}<h2>Alertes intelligentes</h2></div>
      <ul class="adm-ai-alerts-list">${alertsList.join('')}</ul>
    </section>
    <section class="admin-panel adm-ai-card">
      <div class="adm-ai-card__head">${adminIcon('truck', 'sm')}<h2>Recommandations d’achat</h2></div>
      ${recoList ? `<ul class="adm-ai-reco-list">${recoList}</ul>` : adminEmpty('available', 'Aucun réapprovisionnement urgent', 'Aucun article n’est classé en risque élevé actuellement.')}
    </section>
  </div>`;

  const serviceError = data.service_error ? `<div class="admin-ai-error" role="alert">${esc(data.service_error)} Aucune prédiction n’a été produite pour ${data.failed.length} article(s).</div>` : '';
  const warningItems = data.warnings.length ? `<section class="admin-panel admin-ai-warning"><h2>Précautions sur les données du modèle</h2><p>Les prédictions concernées peuvent s’écarter des conditions du dataset d’entraînement ou utiliser une date de réception explicite.</p><ul>${data.warnings.map((warning) => `<li><strong>${esc(warning.item_name)}</strong> : ${esc(warning.message)}${warning.fields?.length ? ` ${warning.fields.map((field) => `${esc(field.field)} = ${field.value} (plage ${field.trained_min}–${field.trained_max})`).join(', ')}` : ''}</li>`).join('')}</ul></section>` : '';
  const failures = data.failed.length && !data.service_error ? `<section class="admin-panel admin-ai-warning"><h2>Prédictions incomplètes</h2><ul>${data.failed.map((failure) => `<li><strong>${esc(failure.item_name)}</strong> : ${esc(failure.message)}</li>`).join('')}</ul></section>` : '';
  const exclusions = data.non_evaluable.length ? `<div class="table-wrap"><table class="admin-table"><thead><tr><th>Article</th><th>Raisons de non-évaluation</th></tr></thead><tbody>${data.non_evaluable.map((item) => `<tr><td><strong>${esc(item.item_name)}</strong><div class="muted">${esc(item.category)}</div></td><td><ul class="admin-ai-reasons">${item.reasons.map((reason) => `<li>${esc(reason.message)}</li>`).join('')}</ul></td></tr>`).join('')}</tbody></table></div>` : adminEmpty('available', 'Tous les articles évaluables', 'Aucun article n’a été exclu pour données manquantes.');
  const predictionsTable = data.predictions.length ? `<div class="table-wrap"><table class="admin-table adm-ai-table"><thead><tr><th>Article</th><th>Catégorie</th><th>Demande prévue (${data.forecast_horizon_days} j)</th><th class="right">Stock actuel</th><th class="right">Délai / Attendu</th><th>Risque de rupture</th><th>Action</th></tr></thead><tbody id="admin-ai-prediction-rows"></tbody></table></div>` : adminEmpty('items', 'Aucune prédiction disponible', 'Les prédictions apparaîtront dès que des articles disposeront de données complètes et compatibles.');

  return `${serviceError}${kpisHtml}${controlsHtml}${analyticsGrid}${insightsGrid}
    <section class="admin-panel admin-panel--flush adm-ai-table-panel">
      <div class="admin-panel__heading admin-panel__heading--padded"><div><span class="admin-section-kicker">Prévision par article</span><h2>Détails et actions recommandées</h2></div>${adminIcon('alert')}</div>
      ${predictionsTable}
    </section>
    ${warningItems}${failures}
    <section class="admin-panel admin-panel--flush adm-ai-table-panel">
      <div class="admin-panel__heading admin-panel__heading--padded"><div><span class="admin-section-kicker">Qualité des données</span><h2>Articles non évaluables</h2></div>${adminIcon('items')}</div>
      ${exclusions}
    </section>
    <p class="supply-season-note">Le modèle Random Forest a été entraîné sur un dataset synthétique. La probabilité affichée est une estimation du modèle, pas une garantie de rupture.</p>`;
}

function renderAdminItemsContent() {
  const slot = $('#adm-items-slot');
  if (!slot) return;
  const all = state.items || [];
  const q = String(state.adminItemsQuery || '').trim().toLowerCase();
  const cat = state.adminItemsCat || 'all';
  const avail = state.adminItemsAvail || 'all';
  const viewMode = state.adminItemsView || 'list';
  const selected = state.adminItemsSelected || (state.adminItemsSelected = new Set());

  const filtered = all.filter((item) => {
    if (cat !== 'all' && String(item.category_id) !== String(cat)) return false;
    if (avail === 'available' && !item.available) return false;
    if (avail === 'unavailable' && item.available) return false;
    if (avail === 'veg' && !item.vegetarian) return false;
    if (avail === 'spicy' && !item.spicy) return false;
    if (q) {
      const hay = `${item.name || ''} ${item.description || ''} ${item.category_name || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pageSize = 6;
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Number(state.adminItemsPage || 1)), totalPages);
  state.adminItemsPage = page;
  const startIdx = (page - 1) * pageSize;
  const visible = filtered.slice(startIdx, startIdx + pageSize);

  const countEl = $('#adm-items-count');
  if (countEl) countEl.textContent = `${total} article(s)`;

  if (!all.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('items', 'Aucun article', 'Créez un article pour commencer à composer votre carte.')}</section>`;
    return;
  }
  if (!visible.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('search', 'Aucun article ne correspond à votre recherche.', 'Essayez un autre filtre ou mot-clé.')}</section>`;
    return;
  }

  const allVisibleSelected = visible.every((it) => selected.has(it.id));

  const bodyHtml = viewMode === 'grid'
    ? `<div class="adm-items-grid">${visible.map((item) => {
      const st = item.available ? ['Disponible', 'is-ok'] : item.manually_available === false ? ['Désactivé', 'is-off'] : ['Rupture', 'is-out'];
      return `<article class="adm-item-card">
        <div class="adm-item-card__media">${adminMedia(item, 'items')}<span class="adm-item-cat-pill">${esc(item.category_name)}</span></div>
        <div class="adm-item-card__body">
          <div class="adm-item-card__top"><strong>${esc(item.name)}</strong><strong class="adm-item-price">${money(item.price)}</strong></div>
          <div class="admin-entity__tags">${badges(item)}</div>
          <div class="adm-item-avail">
            <label class="adm-check-wrap"><input type="checkbox" data-act="avail" data-id="${item.id}" ${item.available ? 'checked' : ''} aria-label="Disponible à la commande : ${esc(item.name)}"></label>
            <span class="adm-item-status ${st[1]}">${st[0]}</span>
          </div>
          <div class="adm-item-actions">
            <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="item-edit" data-id="${item.id}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
            <button type="button" class="adm-item-btn adm-item-btn--del" data-act="item-del" data-id="${item.id}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
          </div>
        </div>
      </article>`;
    }).join('')}</div>`
    : `<div class="table-wrap"><table class="admin-table adm-items-table"><thead><tr>
        <th class="adm-col-check"><input type="checkbox" data-act="items-select-all" ${allVisibleSelected ? 'checked' : ''} aria-label="Tout sélectionner"></th>
        <th>Article</th><th>Catégorie</th><th>Prix</th><th>Disponibilité</th><th>Actions</th>
      </tr></thead><tbody>
      ${visible.map((item) => {
        const st = item.available ? ['Disponible', 'is-ok', 'available'] : item.manually_available === false ? ['Désactivé', 'is-off', 'cancelled'] : ['Rupture', 'is-out', 'alert'];
        return `<tr>
          <td class="adm-col-check"><input type="checkbox" data-act="items-select" data-id="${item.id}" ${selected.has(item.id) ? 'checked' : ''} aria-label="Sélectionner ${esc(item.name)}"></td>
          <td><div class="admin-entity"><div class="admin-entity__media">${adminMedia(item, 'items')}</div><div class="admin-entity__copy"><strong>${esc(item.name)}</strong><div class="admin-entity__tags">${badges(item)}</div></div></div></td>
          <td><span class="adm-item-cat-pill">${adminIcon('menus', 'sm')}<span>${esc(item.category_name)}</span></span></td>
          <td class="numeric-cell"><strong class="adm-item-price">${money(item.price)}</strong></td>
          <td><div class="adm-item-avail"><label class="adm-check-wrap"><input type="checkbox" data-act="avail" data-id="${item.id}" ${item.available ? 'checked' : ''} aria-label="Disponible à la commande : ${esc(item.name)}"></label><span class="adm-item-status ${st[1]}">${st[0]}</span>${item.stock_status === 'low' ? '<span class="badge badge-warning">Stock faible</span>' : ''}</div></td>
          <td><div class="adm-item-actions"><button type="button" class="adm-item-btn adm-item-btn--edit" data-act="item-edit" data-id="${item.id}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button><button type="button" class="adm-item-btn adm-item-btn--del" data-act="item-del" data-id="${item.id}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button></div></td>
        </tr>`;
      }).join('')}
      </tbody></table></div>`;

  const from = startIdx + 1;
  const to = startIdx + visible.length;
  const pageButtons = Array.from({ length: totalPages }, (_, idx) => idx + 1)
    .map((n) => `<button type="button" class="adm-page-btn ${n === page ? 'is-active' : ''}" data-act="items-page" data-page="${n}" aria-current="${n === page ? 'page' : 'false'}">${n}</button>`)
    .join('');

  const paginationHtml = `<div class="adm-pagination">
    <span class="adm-pagination__info">Affichage de ${from} à ${to} sur ${total} article${total > 1 ? 's' : ''}</span>
    <div class="adm-pagination__controls">
      <button type="button" class="adm-page-btn" data-act="items-page" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Page précédente">‹</button>
      ${pageButtons}
      <button type="button" class="adm-page-btn" data-act="items-page" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Page suivante">›</button>
    </div>
  </div>`;

  slot.innerHTML = viewMode === 'grid'
    ? `${bodyHtml}<section class="admin-panel adm-items-pag-card">${paginationHtml}</section>`
    : `<section class="admin-panel adm-items-panel">${bodyHtml}${paginationHtml}</section>`;
}

async function adminItems() {
  const [items, cats] = await Promise.all([api('GET', '/items'), api('GET', '/categories')]);
  state.categories = cats; state.items = items;
  const totalCount = items.length;
  const availCount = items.filter((i) => i.available).length;
  const unavailCount = totalCount - availCount;
  const availPct = totalCount ? ((availCount / totalCount) * 100).toFixed(1).replace('.', ',') : '0,0';
  const unavailPct = totalCount ? ((unavailCount / totalCount) * 100).toFixed(1).replace('.', ',') : '0,0';

  const kpisHtml = `<div class="adm-items-kpis">
    ${adminKpi('Total des articles', totalCount, 'items', 'terracotta')}
    ${adminKpi('Disponibles', availCount, 'available', 'green', `<span class="adm-kpi-pct is-ok">${availPct} %</span>`)}
    ${adminKpi('En rupture', unavailCount, 'alert', 'red', `<span class="adm-kpi-pct is-out">${unavailPct} %</span>`)}
    ${adminKpi('Catégories', cats.length, 'layers', 'gold')}
  </div>`;

  const catVal = state.adminItemsCat || 'all';
  const availVal = state.adminItemsAvail || 'all';
  const queryVal = state.adminItemsQuery || '';
  const viewMode = state.adminItemsView || 'list';

  const toolbarHtml = `<div class="adm-items-toolbar">
    <span class="adm-items-count" id="adm-items-count">${totalCount} article(s)</span>
    <div class="adm-items-search">
      <span class="adm-items-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
      <input id="admin-items-search" type="search" value="${esc(queryVal)}" placeholder="Rechercher un article..." aria-label="Rechercher un article">
    </div>
    <select class="adm-items-select" data-act="items-cat-filter" aria-label="Filtrer par catégorie">
      <option value="all" ${catVal === 'all' ? 'selected' : ''}>Toutes les catégories</option>
      ${cats.map((c) => `<option value="${c.id}" ${String(catVal) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
    </select>
    <div class="adm-items-filter-wrap">
      <span class="adm-items-filter-icon" aria-hidden="true">${adminIcon('filter', 'sm')}</span>
      <select class="adm-items-select adm-items-select--with-icon" data-act="items-avail-filter" aria-label="Filtrer par disponibilité ou caractéristique">
        <option value="all" ${availVal === 'all' ? 'selected' : ''}>Filtrer</option>
        <option value="available" ${availVal === 'available' ? 'selected' : ''}>Disponibles</option>
        <option value="unavailable" ${availVal === 'unavailable' ? 'selected' : ''}>Rupture / Désactivés</option>
        <option value="veg" ${availVal === 'veg' ? 'selected' : ''}>Végétarien</option>
        <option value="spicy" ${availVal === 'spicy' ? 'selected' : ''}>Épicé</option>
      </select>
    </div>
    <div class="adm-items-view-toggle" role="group" aria-label="Mode d’affichage">
      <button type="button" class="adm-view-btn ${viewMode === 'grid' ? 'is-active' : ''}" data-act="items-view" data-view="grid" aria-label="Vue grille" aria-pressed="${viewMode === 'grid'}">${adminIcon('categories', 'sm')}</button>
      <button type="button" class="adm-view-btn ${viewMode === 'list' ? 'is-active' : ''}" data-act="items-view" data-view="list" aria-label="Vue liste" aria-pressed="${viewMode === 'list'}">${adminIcon('list', 'sm')}</button>
    </div>
    <button type="button" class="adm-items-add-btn" data-act="item-edit">${adminIcon('plus', 'sm')}<span>Nouvel article</span></button>
  </div>`;

  setTimeout(() => renderAdminItemsContent(), 0);
  return `${kpisHtml}${toolbarHtml}<div id="adm-items-slot"></div>`;
}

function renderAdminCategoriesContent() {
  const slot = $('#adm-cat-slot');
  if (!slot) return;
  const all = state.categories || [];
  const q = String(state.adminCatQuery || '').trim().toLowerCase();
  const filter = state.adminCatFilter || 'all';
  const viewMode = state.adminCatView || 'grid';

  const filtered = all.filter((c) => {
    if (filter === 'with_items' && !(Number(c.item_count) > 0)) return false;
    if (filter === 'empty' && Number(c.item_count) > 0) return false;
    if (q) {
      const hay = `${c.name || ''} ${c.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const countEl = $('#adm-cat-count');
  if (countEl) countEl.textContent = `${filtered.length} catégorie(s)`;

  if (!all.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('categories', 'Aucune catégorie', 'Créez une catégorie pour organiser vos articles.')}</section>`;
    return;
  }
  if (!filtered.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('search', 'Aucune catégorie ne correspond à votre recherche.', 'Essayez un autre nom ou filtre.')}</section>`;
    return;
  }

  if (viewMode === 'list') {
    slot.innerHTML = `<section class="admin-panel adm-cat-panel"><div class="table-wrap"><table class="admin-table adm-cat-table">
      <thead><tr><th>Catégorie</th><th>Description</th><th class="right">Position</th><th class="right">Articles</th><th>Actions</th></tr></thead>
      <tbody>${filtered.map((c) => `<tr>
        <td><div class="admin-entity"><div class="admin-entity__media">${adminMedia(c, 'categories')}</div><strong>${esc(c.name)}</strong></div></td>
        <td class="muted">${esc(c.description || 'Aucune description.')}</td>
        <td class="numeric-cell"><span class="adm-cat-pos-pill">Position ${c.position}</span></td>
        <td class="numeric-cell"><span class="adm-cat-count-pill">${c.item_count} article(s)</span></td>
        <td><div class="adm-item-actions">
          <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="cat-edit" data-id="${c.id}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
          <button type="button" class="adm-item-btn adm-item-btn--del" data-act="cat-del" data-id="${c.id}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
        </div></td>
      </tr>`).join('')}</tbody>
    </table></div></section>`;
    return;
  }

  slot.innerHTML = `<div class="adm-cat-grid">${filtered.map((category) => `<article class="adm-cat-card">
    <div class="adm-cat-card__media">
      ${adminMedia(category, 'categories')}
      <span class="adm-cat-emoji-badge" aria-hidden="true">${esc(category.emoji || '🍽️')}</span>
    </div>
    <div class="adm-cat-card__body">
      <div class="adm-cat-card__meta">
        <span class="adm-cat-pos">Position ${category.position}</span>
        <span class="adm-cat-count-pill">${category.item_count} article(s)</span>
      </div>
      <h2>${esc(category.name)}</h2>
      <p>${esc(category.description || 'Aucune description.')}</p>
      <div class="adm-cat-card__actions">
        <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="cat-edit" data-id="${category.id}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
        <button type="button" class="adm-item-btn adm-item-btn--del" data-act="cat-del" data-id="${category.id}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
      </div>
    </div>
  </article>`).join('')}</div>`;
}

async function adminCategories() {
  const cats = state.categories = await api('GET', '/categories');
  const totalCats = cats.length;
  const totalAssoc = cats.reduce((sum, c) => sum + (Number(c.item_count) || 0), 0);
  const activeCats = cats.filter((c) => Number(c.item_count) > 0).length;
  const activePct = totalCats ? Math.round((activeCats / totalCats) * 100) : 0;
  const avgPerCat = totalCats ? (totalAssoc / totalCats).toFixed(1).replace('.', ',') : '0,0';

  const kpisHtml = `<div class="adm-cat-kpis">
    ${adminKpi('Total des catégories', totalCats, 'layers', 'gold')}
    ${adminKpi('Articles associés', totalAssoc, 'items', 'terracotta')}
    ${adminKpi('Catégories actives', activeCats, 'available', 'green', `<span class="adm-kpi-pct is-ok">${activePct} %</span>`)}
    ${adminKpi('Articles par catégorie', avgPerCat, 'stock', 'orange')}
  </div>`;

  const qVal = state.adminCatQuery || '';
  const fVal = state.adminCatFilter || 'all';
  const viewMode = state.adminCatView || 'grid';

  const toolbarHtml = `<div class="adm-cat-toolbar">
    <span class="adm-items-count" id="adm-cat-count">${totalCats} catégorie(s)</span>
    <div class="adm-items-search">
      <span class="adm-items-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
      <input id="admin-cat-search" type="search" value="${esc(qVal)}" placeholder="Rechercher une catégorie..." aria-label="Rechercher une catégorie">
    </div>
    <select class="adm-items-select" data-act="cat-filter" aria-label="Filtrer les catégories">
      <option value="all" ${fVal === 'all' ? 'selected' : ''}>Toutes les catégories</option>
      <option value="with_items" ${fVal === 'with_items' ? 'selected' : ''}>Avec articles</option>
      <option value="empty" ${fVal === 'empty' ? 'selected' : ''}>Vides (0 article)</option>
    </select>
    <div class="adm-items-view-toggle" role="group" aria-label="Mode d’affichage">
      <button type="button" class="adm-view-btn adm-cat-view-btn ${viewMode === 'grid' ? 'is-active' : ''}" data-act="cat-view" data-view="grid" aria-label="Vue grille" aria-pressed="${viewMode === 'grid'}">${adminIcon('categories', 'sm')}</button>
      <button type="button" class="adm-view-btn adm-cat-view-btn ${viewMode === 'list' ? 'is-active' : ''}" data-act="cat-view" data-view="list" aria-label="Vue liste" aria-pressed="${viewMode === 'list'}">${adminIcon('list', 'sm')}</button>
    </div>
    <button type="button" class="adm-items-add-btn" data-act="cat-edit">${adminIcon('plus', 'sm')}<span>Nouvelle catégorie</span></button>
  </div>`;

  setTimeout(() => renderAdminCategoriesContent(), 0);
  return `${kpisHtml}${toolbarHtml}<div id="adm-cat-slot"></div>`;
}

function renderAdminMenusContent() {
  const slot = $('#adm-menus-slot');
  if (!slot) return;
  const all = state.menus || [];
  const itemsById = new Map((state.items || []).map((i) => [Number(i.id), i]));
  const q = String(state.adminMenusQuery || '').trim().toLowerCase();
  const status = state.adminMenusStatus || 'all';
  const viewMode = state.adminMenusView || 'grid';

  const filtered = all.filter((m) => {
    if (status === 'active' && !m.active) return false;
    if (status === 'inactive' && m.active) return false;
    if (q) {
      const comp = (m.items || []).map((i) => i.name).join(' ');
      const hay = `${m.name || ''} ${m.description || ''} ${comp}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const countEl = $('#adm-menus-count');
  if (countEl) countEl.textContent = `${filtered.length} menu(s)`;

  if (!all.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('menus', 'Aucun menu', 'Créez un menu pour proposer une composition à vos clients.')}</section>`;
    return;
  }
  if (!filtered.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('search', 'Aucun menu ne correspond à votre recherche.', 'Essayez un autre nom ou filtre.')}</section>`;
    return;
  }

  const menuMedia = (m) => {
    if (m.image) return adminMedia(m, 'menus');
    const firstItem = (m.items || []).map((it) => itemsById.get(Number(it.id || it.item_id))).find((it) => it?.image);
    return adminMedia(firstItem ? { ...m, image: firstItem.image } : m, 'menus');
  };

  if (viewMode === 'list') {
    slot.innerHTML = `<section class="admin-panel adm-menus-panel"><div class="table-wrap"><table class="admin-table adm-menus-table">
      <thead><tr><th>Menu</th><th>Description</th><th>Composition</th><th class="right">Prix</th><th>Statut</th><th>Actions</th></tr></thead>
      <tbody>${filtered.map((menu) => `<tr>
        <td><div class="admin-entity"><div class="admin-entity__media">${menuMedia(menu)}</div><strong>${esc(menu.name)}</strong></div></td>
        <td class="muted">${esc(menu.description || 'Aucune description.')}</td>
        <td>${menu.items.length ? esc(menu.items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ''}${i.name}`).join(', ')) : '<span class="muted">Aucun article</span>'}</td>
        <td class="numeric-cell"><span class="adm-menu-price-pill">${money(menu.price)}</span></td>
        <td><span class="adm-menu-status ${menu.active ? 'is-active' : 'is-inactive'}">${menu.active ? '✓ Actif' : 'Inactif'}</span></td>
        <td><div class="adm-item-actions">
          <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="menu-edit" data-id="${menu.id}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
          <button type="button" class="adm-item-btn adm-item-btn--del" data-act="menu-del" data-id="${menu.id}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
        </div></td>
      </tr>`).join('')}</tbody>
    </table></div></section>`;
    return;
  }

  slot.innerHTML = `<div class="adm-menus-grid">${filtered.map((menu) => `<article class="adm-menu-card">
    <div class="adm-menu-card__media">
      ${menuMedia(menu)}
      <span class="adm-cat-emoji-badge" aria-hidden="true">${esc(menu.emoji || '🍽️')}</span>
      <span class="adm-menu-status adm-menu-status--overlay ${menu.active ? 'is-active' : 'is-inactive'}">${menu.active ? '✓ Actif' : 'Inactif'}</span>
    </div>
    <div class="adm-menu-card__body">
      <div class="adm-menu-card__head">
        <div class="adm-menu-card__title"><span class="adm-menu-card__emoji" aria-hidden="true">${esc(menu.emoji || '🍽️')}</span><h2>${esc(menu.name)}</h2></div>
        <span class="adm-menu-price-pill">${money(menu.price)}</span>
      </div>
      <p class="adm-menu-card__desc">${esc(menu.description || 'Aucune description.')}</p>
      <div class="adm-menu-comp">
        <div class="adm-menu-comp__copy">
          <h3>Composition</h3>
          ${menu.items.length ? `<ul>${menu.items.map((item) => `<li>${item.qty > 1 ? `${item.qty} × ` : ''}${esc(item.name)}</li>`).join('')}</ul>` : '<span class="muted small">Aucun article associé</span>'}
        </div>
        <span class="adm-menu-comp__watermark" aria-hidden="true">${adminIcon('menus', 'lg')}</span>
      </div>
      <div class="adm-cat-card__actions">
        <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="menu-edit" data-id="${menu.id}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
        <button type="button" class="adm-item-btn adm-item-btn--del" data-act="menu-del" data-id="${menu.id}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
      </div>
    </div>
  </article>`).join('')}</div>`;
}

async function adminMenus() {
  const [menus, items] = await Promise.all([api('GET', '/admin/menus'), api('GET', '/items')]);
  state.menus = menus; state.items = items;
  const totalMenus = menus.length;
  const activeCount = menus.filter((m) => m.active).length;
  const inactiveCount = totalMenus - activeCount;
  const activePct = totalMenus ? Math.round((activeCount / totalMenus) * 100) : 0;
  const inactivePct = totalMenus ? Math.round((inactiveCount / totalMenus) * 100) : 0;
  const avgPrice = totalMenus ? Math.round(menus.reduce((s, m) => s + (Number(m.price) || 0), 0) / totalMenus) : 0;

  const kpisHtml = `<div class="adm-menus-kpis">
    ${adminKpi('Total des menus', totalMenus, 'layers', 'gold')}
    ${adminKpi('Menus actifs', activeCount, 'available', 'green', `<span class="adm-kpi-pct is-ok">${activePct} %</span>`)}
    ${adminKpi('Menus inactifs', inactiveCount, 'pause', 'red', `<span class="adm-kpi-pct is-out">${inactivePct} %</span>`)}
    ${adminKpi('Prix moyen', money(avgPrice), 'promos', 'orange')}
  </div>`;

  const qVal = state.adminMenusQuery || '';
  const stVal = state.adminMenusStatus || 'all';
  const viewMode = state.adminMenusView || 'grid';

  const toolbarHtml = `<div class="adm-menus-toolbar">
    <span class="adm-items-count" id="adm-menus-count">${totalMenus} menu(s)</span>
    <div class="adm-items-search">
      <span class="adm-items-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
      <input id="admin-menus-search" type="search" value="${esc(qVal)}" placeholder="Rechercher un menu..." aria-label="Rechercher un menu">
    </div>
    <select class="adm-items-select" data-act="menus-status-filter" aria-label="Filtrer par statut">
      <option value="all" ${stVal === 'all' ? 'selected' : ''}>Tous les statuts</option>
      <option value="active" ${stVal === 'active' ? 'selected' : ''}>Actifs</option>
      <option value="inactive" ${stVal === 'inactive' ? 'selected' : ''}>Inactifs</option>
    </select>
    <div class="adm-items-view-toggle" role="group" aria-label="Mode d’affichage">
      <button type="button" class="adm-view-btn adm-menus-view-btn ${viewMode === 'grid' ? 'is-active' : ''}" data-act="menus-view" data-view="grid" aria-label="Vue grille" aria-pressed="${viewMode === 'grid'}">${adminIcon('categories', 'sm')}</button>
      <button type="button" class="adm-view-btn adm-menus-view-btn ${viewMode === 'list' ? 'is-active' : ''}" data-act="menus-view" data-view="list" aria-label="Vue liste" aria-pressed="${viewMode === 'list'}">${adminIcon('list', 'sm')}</button>
    </div>
    <button type="button" class="adm-items-add-btn" data-act="menu-edit">${adminIcon('plus', 'sm')}<span>Nouveau menu</span></button>
  </div>`;

  setTimeout(() => renderAdminMenusContent(), 0);
  return `${kpisHtml}${toolbarHtml}<div id="adm-menus-slot"></div>`;
}

function promoStatusOf(promo) {
  const expired = Boolean(promo.expires_at && new Date(promo.expires_at) < new Date());
  if (expired) return { key: 'expired', label: 'Expiré', cls: 'is-expired' };
  if (promo.active) return { key: 'active', label: '✓ Actif', cls: 'is-active' };
  return { key: 'inactive', label: 'Inactif', cls: 'is-inactive' };
}

function renderAdminPromosContent() {
  const slot = $('#adm-promos-slot');
  if (!slot) return;
  const all = state.promos || [];
  const q = String(state.adminPromosQuery || '').trim().toLowerCase();
  const stFilter = state.adminPromosStatus || 'all';
  const viewMode = state.adminPromosView || 'grid';

  const filtered = all.filter((p) => {
    const st = promoStatusOf(p);
    if (stFilter !== 'all' && st.key !== stFilter) return false;
    if (q && !String(p.code || '').toLowerCase().includes(q)) return false;
    return true;
  });

  const countEl = $('#adm-promos-count');
  if (countEl) countEl.textContent = `${filtered.length} code(s) promotionnel(s)`;

  if (!all.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('promos', 'Aucune promotion', 'Créez un code pour mettre en place une offre.')}</section>`;
    return;
  }
  if (!filtered.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('search', 'Aucun code ne correspond à votre recherche.', 'Essayez un autre code ou statut.')}</section>`;
    return;
  }

  if (viewMode === 'list') {
    slot.innerHTML = `<section class="admin-panel adm-promos-panel"><div class="table-wrap"><table class="admin-table adm-promos-table">
      <thead><tr><th>Code</th><th>Remise</th><th>Commande minimale</th><th>Expiration</th><th>Statut</th><th>Actions</th></tr></thead>
      <tbody>${filtered.map((promo) => {
        const st = promoStatusOf(promo);
        const value = promo.type === 'percent' ? `${promo.value} %` : money(promo.value);
        return `<tr>
          <td><strong class="adm-promo-code-inline">${esc(promo.code)}</strong></td>
          <td><span class="adm-promo-val-pill">${value} de remise</span></td>
          <td>${promo.min_order ? money(promo.min_order) : '<span class="muted">Aucun minimum</span>'}</td>
          <td>${promo.expires_at ? esc(promo.expires_at) : '<span class="muted">Sans date d’expiration</span>'}</td>
          <td><span class="adm-promo-status ${st.cls}">${st.label}</span></td>
          <td><div class="adm-item-actions">
            <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="promo-edit" data-code="${esc(promo.code)}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
            <button type="button" class="adm-item-btn adm-item-btn--del" data-act="promo-del" data-code="${esc(promo.code)}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
          </div></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div></section>`;
    return;
  }

  slot.innerHTML = `<div class="adm-promos-grid">${filtered.map((promo, idx) => {
    const st = promoStatusOf(promo);
    const value = promo.type === 'percent' ? `${promo.value} %` : money(promo.value);
    const bannerClass = promo.type === 'percent' || idx % 2 === 0 ? 'is-warm-red' : 'is-warm-gold';
    const bgImg = promo.type === 'percent' || idx % 2 === 0 ? '/images/items-hero-banner.jpg' : '/images/login-restaurant.jpg';
    return `<article class="adm-promo-card">
      <div class="adm-promo-card__visual ${bannerClass}" style="background-image:url('${bgImg}')">
        <div class="adm-promo-card__overlay">
          <div class="adm-promo-callout"><strong>-${value}</strong><span>${promo.type === 'percent' ? 'sur votre commande' : 'de remise'}</span></div>
        </div>
        <span class="adm-cat-emoji-badge" aria-hidden="true">${adminIcon('promos', 'sm')}</span>
        <span class="adm-promo-status adm-promo-status--overlay ${st.cls}">${st.label}</span>
      </div>
      <div class="adm-promo-card__body">
        <div class="adm-promo-card__head">
          <div class="adm-promo-card__title">${adminIcon('gift', 'sm')}<h2>${esc(promo.code)}</h2></div>
          <span class="adm-promo-val-pill">${value} de remise</span>
        </div>
        <dl class="adm-promo-conds">
          <div><dt>${adminIcon('calendar', 'sm')}<span>Commande minimale</span></dt><dd>${promo.min_order ? money(promo.min_order) : 'Aucun minimum'}</dd></div>
          <div><dt>${adminIcon('calendar', 'sm')}<span>Expiration</span></dt><dd>${promo.expires_at ? esc(promo.expires_at) : 'Sans date d’expiration'}</dd></div>
        </dl>
        <div class="adm-promo-card__foot">
          <div class="adm-item-actions">
            <button type="button" class="adm-item-btn adm-item-btn--edit" data-act="promo-edit" data-code="${esc(promo.code)}">${adminIcon('pencil', 'sm')}<span>Modifier</span></button>
            <button type="button" class="adm-item-btn adm-item-btn--del" data-act="promo-del" data-code="${esc(promo.code)}">${adminIcon('trash', 'sm')}<span>Supprimer</span></button>
          </div>
          <details class="adm-cust-menu">
            <summary class="adm-cust-menu-btn" aria-label="Plus d’actions pour ${esc(promo.code)}">${adminIcon('more', 'sm')}</summary>
            <div class="adm-cust-popover">
              <button type="button" data-act="promo-copy" data-code="${esc(promo.code)}">${adminIcon('copy', 'sm')}<span>Copier le code</span></button>
            </div>
          </details>
        </div>
      </div>
    </article>`;
  }).join('')}</div>`;
}

async function adminPromos() {
  state.promos = await api('GET', '/admin/promos');
  const promos = state.promos || [];
  const totalCodes = promos.length;
  const activeCount = promos.filter((p) => promoStatusOf(p).key === 'active').length;
  const expiredCount = promos.filter((p) => promoStatusOf(p).key === 'expired').length;
  const activePct = totalCodes ? Math.round((activeCount / totalCodes) * 100) : 0;
  const expiredPct = totalCodes ? Math.round((expiredCount / totalCodes) * 100) : 0;

  const pctPromos = promos.filter((p) => p.type === 'percent');
  const fixedPromos = promos.filter((p) => p.type === 'fixed');
  let avgDisplay = '—';
  if (pctPromos.length && !fixedPromos.length) {
    avgDisplay = `${(pctPromos.reduce((s, p) => s + Number(p.value || 0), 0) / pctPromos.length).toFixed(2).replace('.', ',')} %`;
  } else if (fixedPromos.length && !pctPromos.length) {
    avgDisplay = money(Math.round(fixedPromos.reduce((s, p) => s + Number(p.value || 0), 0) / fixedPromos.length));
  } else if (pctPromos.length) {
    avgDisplay = `${(pctPromos.reduce((s, p) => s + Number(p.value || 0), 0) / pctPromos.length).toFixed(1).replace('.', ',')} %`;
  }

  const kpisHtml = `<div class="adm-promos-kpis">
    ${adminKpi('Total des codes', totalCodes, 'promos', 'orange')}
    ${adminKpi('Codes actifs', activeCount, 'available', 'green', `<span class="adm-kpi-pct is-ok">${activePct} %</span>`)}
    ${adminKpi('Codes expirés', expiredCount, 'pause', 'red', `<span class="adm-kpi-pct is-out">${expiredPct} %</span>`)}
    ${adminKpi('Remise moyenne', avgDisplay, 'promos', 'gold', pctPromos.length && fixedPromos.length ? 'Moyenne des codes en %' : '')}
  </div>`;

  const qVal = state.adminPromosQuery || '';
  const stVal = state.adminPromosStatus || 'all';
  const viewMode = state.adminPromosView || 'grid';

  const toolbarHtml = `<div class="adm-promos-toolbar">
    <span class="adm-items-count" id="adm-promos-count">${totalCodes} code(s) promotionnel(s)</span>
    <div class="adm-items-search">
      <span class="adm-items-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
      <input id="admin-promos-search" type="search" value="${esc(qVal)}" placeholder="Rechercher un code..." aria-label="Rechercher un code promotionnel">
    </div>
    <select class="adm-items-select" data-act="promos-status-filter" aria-label="Filtrer par statut">
      <option value="all" ${stVal === 'all' ? 'selected' : ''}>Tous les statuts</option>
      <option value="active" ${stVal === 'active' ? 'selected' : ''}>Actifs</option>
      <option value="inactive" ${stVal === 'inactive' ? 'selected' : ''}>Inactifs</option>
      <option value="expired" ${stVal === 'expired' ? 'selected' : ''}>Expirés</option>
    </select>
    <div class="adm-items-view-toggle" role="group" aria-label="Mode d’affichage">
      <button type="button" class="adm-view-btn adm-promos-view-btn ${viewMode === 'grid' ? 'is-active' : ''}" data-act="promos-view" data-view="grid" aria-label="Vue grille" aria-pressed="${viewMode === 'grid'}">${adminIcon('categories', 'sm')}</button>
      <button type="button" class="adm-view-btn adm-promos-view-btn ${viewMode === 'list' ? 'is-active' : ''}" data-act="promos-view" data-view="list" aria-label="Vue liste" aria-pressed="${viewMode === 'list'}">${adminIcon('list', 'sm')}</button>
    </div>
    <button type="button" class="adm-items-add-btn" data-act="promo-edit">${adminIcon('plus', 'sm')}<span>Nouveau code</span></button>
  </div>`;

  setTimeout(() => renderAdminPromosContent(), 0);
  return `${kpisHtml}${toolbarHtml}<div id="adm-promos-slot"></div>`;
}

function customerInitials(name) {
  return String(name || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0] || '').join('').toUpperCase() || '?';
}

function filterAdminCustomers(users) {
  const q = String(state.adminCustQuery || '').trim().toLowerCase();
  const act = state.adminCustActivity || 'all';
  const tierFilter = state.adminCustTier || 'all';
  return (users || []).filter((u) => {
    if (act === 'with_orders' && !(Number(u.orders) > 0)) return false;
    if (act === 'no_orders' && Number(u.orders) > 0) return false;
    if (tierFilter !== 'all' && String(u.tier || 'Bronze') !== tierFilter) return false;
    if (q) {
      const hay = `${u.name || ''} ${u.email || ''} ${u.phone || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderAdminCustomersTable() {
  const slot = $('#adm-cust-table-slot');
  if (!slot) return;
  const all = state.adminCustomersCache || [];
  const filtered = filterAdminCustomers(all);

  if (!all.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('customers', 'Aucun client', 'Les clients apparaîtront ici après leur inscription.')}</section>`;
    return;
  }
  if (!filtered.length) {
    slot.innerHTML = `<section class="admin-panel">${adminEmpty('search', 'Aucun client ne correspond à votre recherche.', 'Essayez un autre nom, email, téléphone ou niveau de fidélité.')}</section>`;
    return;
  }

  const rows = filtered.map((user) => {
    const tier = String(user.tier || 'Bronze');
    const tierKey = tier.toLowerCase();
    return `<tr>
      <td><div class="admin-customer"><span class="adm-cust-avatar">${esc(customerInitials(user.name))}</span><strong>${esc(user.name)}</strong></div></td>
      <td>${user.email ? `<a class="adm-cust-email" href="mailto:${esc(user.email)}">${adminIcon('mail', 'sm')}<span>${esc(user.email)}</span></a>` : '—'}</td>
      <td>${user.phone ? `<span class="adm-cust-phone">${adminIcon('phone', 'sm')}<span>${esc(user.phone)}</span></span>` : '<span class="muted">—</span>'}</td>
      <td class="numeric-cell"><span class="adm-cust-orders-pill">${user.orders}</span></td>
      <td><div class="adm-cust-loyalty"><strong>${Number(user.points || 0).toLocaleString('fr-FR')} pts</strong><span class="adm-tier-badge tier-${esc(tierKey)}">${esc(tier)}</span></div></td>
      <td><time class="adm-cust-date" datetime="${esc(user.created_at)}">${fmtDate(user.created_at)}</time></td>
      <td class="adm-cust-actions-cell">
        <details class="adm-cust-menu">
          <summary class="adm-cust-menu-btn" aria-label="Actions pour ${esc(user.name)}">${adminIcon('more', 'sm')}</summary>
          <div class="adm-cust-popover">
            <button type="button" data-act="cust-view" data-id="${user.id}">${adminIcon('eye', 'sm')}<span>Voir la fiche</span></button>
            ${user.email ? `<button type="button" data-act="cust-copy-email" data-email="${esc(user.email)}">${adminIcon('copy', 'sm')}<span>Copier l’email</span></button>` : ''}
            ${user.email ? `<a href="mailto:${esc(user.email)}">${adminIcon('mail', 'sm')}<span>Envoyer un email</span></a>` : ''}
          </div>
        </details>
      </td>
    </tr>`;
  }).join('');

  slot.innerHTML = `<section class="admin-panel adm-cust-panel"><div class="table-wrap"><table class="admin-table adm-cust-table"><thead><tr><th>Client</th><th>Email</th><th>Téléphone</th><th>Commandes</th><th>Fidélité</th><th>Inscrit le</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

async function adminCustomers() {
  const users = await api('GET', '/admin/users');
  state.adminCustomersCache = users || [];
  const totalClients = state.adminCustomersCache.length;
  const totalOrders = state.adminCustomersCache.reduce((sum, u) => sum + (Number(u.orders) || 0), 0);
  const totalPoints = state.adminCustomersCache.reduce((sum, u) => sum + (Number(u.points) || 0), 0);
  const topCustomer = [...state.adminCustomersCache].sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0))[0];

  const kpisHtml = `<div class="adm-cust-kpis">
    ${adminKpi('Total des clients', totalClients, 'customers', 'terracotta')}
    ${adminKpi('Commandes totales', totalOrders, 'cart', 'green')}
    ${adminKpi('Points de fidélité', `${totalPoints.toLocaleString('fr-FR')} pts`, 'coins', 'gold')}
    <article class="adm-kpi adm-kpi--purple adm-cust-top-kpi">
      <span class="adm-kpi__icon">${adminIcon('rating')}</span>
      <div class="adm-kpi__body"><span class="adm-kpi__label">Client le plus fidèle</span><strong class="adm-kpi__value">${topCustomer ? esc(topCustomer.name) : '—'}</strong></div>
      ${topCustomer ? `<span class="adm-cust-crown" aria-hidden="true">${adminIcon('crown', 'sm')}</span>` : ''}
    </article>
  </div>`;

  const qVal = state.adminCustQuery || '';
  const actVal = state.adminCustActivity || 'all';
  const tierVal = state.adminCustTier || 'all';

  const toolbarHtml = `<div class="adm-cust-toolbar">
    <div class="adm-cust-search">
      <span class="adm-cust-search__icon" aria-hidden="true">${adminIcon('search', 'sm')}</span>
      <input id="admin-customers-search" type="search" value="${esc(qVal)}" placeholder="Rechercher un client (nom, email, téléphone)..." aria-label="Rechercher un client">
    </div>
    <div class="adm-cust-filter-wrap">
      <span class="adm-cust-filter-icon" aria-hidden="true">${adminIcon('filter', 'sm')}</span>
      <select class="adm-cust-select" data-act="cust-activity-filter" aria-label="Filtrer par activité client">
        <option value="all" ${actVal === 'all' ? 'selected' : ''}>Tous les clients</option>
        <option value="with_orders" ${actVal === 'with_orders' ? 'selected' : ''}>Avec commandes</option>
        <option value="no_orders" ${actVal === 'no_orders' ? 'selected' : ''}>Sans commande</option>
      </select>
    </div>
    <div class="adm-cust-filter-wrap">
      <span class="adm-cust-filter-icon adm-cust-filter-icon--gold" aria-hidden="true">${adminIcon('award', 'sm')}</span>
      <select class="adm-cust-select" data-act="cust-tier-filter" aria-label="Filtrer par niveau de fidélité">
        <option value="all" ${tierVal === 'all' ? 'selected' : ''}>Tous les niveaux</option>
        <option value="Bronze" ${tierVal === 'Bronze' ? 'selected' : ''}>Bronze</option>
        <option value="Argent" ${tierVal === 'Argent' ? 'selected' : ''}>Argent</option>
        <option value="Or" ${tierVal === 'Or' ? 'selected' : ''}>Or</option>
      </select>
    </div>
    <button type="button" class="adm-cust-export-btn" data-act="cust-export">${adminIcon('download', 'sm')}<span>Exporter</span></button>
  </div>`;

  setTimeout(() => renderAdminCustomersTable(), 0);
  return `${kpisHtml}${toolbarHtml}<div id="adm-cust-table-slot"></div>`;
}

// ======================= Formulaires d'administration =======================
const yesNo = (name, label) => ({ name, label, type: 'checkbox' });

function itemForm(id) {
  const it = state.items.find((x) => x.id === Number(id));
  openForm({
    title: it ? 'Modifier l\'article' : 'Nouvel article', values: it || { available: true, category_id: state.categories[0]?.id },
    fields: [
      { name: 'name', label: 'Nom', required: true },
      { name: 'category_id', label: 'Catégorie', type: 'select', num: true, options: state.categories.map((c) => ({ value: c.id, label: c.name })) },
      { name: 'price', label: `Prix (${state.config.currency})`, type: 'money', required: true, hint: 'Prix TTC, par exemple 12,50' },
      { name: 'emoji', label: 'Emoji', hint: 'Un emoji pour illustrer le plat' },
      { name: 'image', label: 'Photo (URL)', hint: 'Lien https:// vers une photo du plat' },
      { name: 'description', label: 'Description', type: 'textarea' },
      yesNo('available', 'Disponible à la commande'), yesNo('vegetarian', 'Végétarien'), yesNo('spicy', 'Épicé'),
    ],
    onSubmit: async (d) => { await api(it ? 'PUT' : 'POST', '/admin/items' + (it ? '/' + it.id : ''), d); toast('Article enregistré'); reloadAdmin(); },
  });
}

function categoryForm(id) {
  const c = state.categories.find((x) => x.id === Number(id));
  openForm({
    title: c ? 'Modifier la catégorie' : 'Nouvelle catégorie', values: c || { position: state.categories.length },
    fields: [{ name: 'name', label: 'Nom', required: true }, { name: 'emoji', label: 'Emoji' }, { name: 'image', label: 'Photo (URL)' }, { name: 'description', label: 'Description' },
      { name: 'position', label: 'Ordre d\'affichage', type: 'number' }],
    onSubmit: async (d) => { d.position = Number(d.position) || 0; await api(c ? 'PUT' : 'POST', '/admin/categories' + (c ? '/' + c.id : ''), d); toast('Catégorie enregistrée'); reloadAdmin(); },
  });
}

function menuForm(id) {
  const m = state.menus.find((x) => x.id === Number(id));
  openForm({
    title: m ? 'Modifier le menu' : 'Nouveau menu', values: m ? { ...m } : { active: true },
    fields: [{ name: 'name', label: 'Nom', required: true }, { name: 'emoji', label: 'Emoji' },
      { name: 'price', label: `Prix du menu (${state.config.currency})`, type: 'money', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'items', label: 'Composition (cochez les articles et la quantité)', type: 'mult', options: state.items.map((i) => ({ value: i.id, label: i.name })) },
      yesNo('active', 'Menu proposé aux clients')],
    onSubmit: async (d) => { await api(m ? 'PUT' : 'POST', '/admin/menus' + (m ? '/' + m.id : ''), d); toast('Menu enregistré'); reloadAdmin(); },
  });
}

function promoForm(code) {
  const p = state.promos.find((x) => x.code === code);
  const v = p ? { ...p, value: p.type === 'fixed' ? (p.value / 100).toFixed(2) : p.value } : { type: 'percent', active: true };
  openForm({
    title: p ? 'Modifier le code' : 'Nouveau code promo', values: v,
    fields: [{ name: 'code', label: 'Code', required: true, readonly: !!p, hint: 'Lettres et chiffres, par exemple ETE20' },
      { name: 'type', label: 'Type de remise', type: 'select', options: [{ value: 'percent', label: 'Pourcentage' }, { value: 'fixed', label: 'Montant fixe' }] },
      { name: 'value', label: 'Valeur', required: true, hint: `Pourcentage (10) ou montant en ${state.config.currency} (5,00)` },
      { name: 'min_order', label: 'Commande minimale', type: 'money', hint: 'Laisser vide pour aucun minimum' },
      { name: 'expires_at', label: 'Date d\'expiration', type: 'date' }, yesNo('active', 'Code actif')],
    onSubmit: async (d) => {
      d.value = d.type === 'fixed' ? toCents(d.value) : Math.round(Number(String(d.value).replace(',', '.')));
      if (!Number.isFinite(d.value)) throw new Error('Valeur invalide');
      d.expires_at = d.expires_at || null;
      await api(p ? 'PUT' : 'POST', '/admin/promos' + (p ? '/' + encodeURIComponent(p.code) : ''), d); toast('Code enregistré'); reloadAdmin();
    },
  });
}

async function adminOrderDialog(id) {
  const d = $('#dialog');
  d.dataset.orderId = String(id);
  d.innerHTML = '<p class="muted" role="status">Chargement de la commande…</p><button class="btn secondary small" data-act="close">Fermer</button>';
  if (!d.open) d.showModal();
  let o;
  try { o = await api('GET', '/admin/orders/' + id); }
  catch (error) {
    if (d.dataset.orderId === String(id)) d.innerHTML = `<div class="error-box" role="alert">${esc(error.message || 'Impossible de charger la commande.')}</div><button class="btn secondary small" data-act="close">Fermer</button>`;
    return;
  }
  if (d.dataset.orderId !== String(id)) return;
  d.innerHTML = `${orderReceipt(o)}<p class="small muted" style="margin-top:12px">${esc(o.customer_name)} · ${esc(o.phone)}${o.address ? ' · ' + esc(o.address) : ''}${o.note ? '<br>Note : ' + esc(o.note) : ''}</p>
    <section class="card order-history admin-order-history" id="admin-order-history-slot" data-order-id="${o.id}" data-current-status="${esc(o.status)}" style="margin-top:16px">${historyMarkup([], { scope: 'admin', currentStatus: o.status, loading: true })}</section>
    <div class="row" style="justify-content:flex-end"><button class="btn secondary" data-act="close">Fermer</button></div>`;
  fetchOrderHistory($('#admin-order-history-slot'), 'admin');
}

// ======================= Actions (clics) =======================
const confirmDel = (msg) => window.confirm(msg);
const actions = {
  'scroll-anchor'(el, e) { e.preventDefault(); $(el.getAttribute('href'))?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); },
  'order-filter'(el) {
    state.ordersFilter = el.dataset.status || 'all';
    $$('.order-filter-bar .chip').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.status === state.ordersFilter)));
    $$('.order-card[data-status]').forEach((card) => {
      const status = card.dataset.status;
      const matches = state.ordersFilter === 'all' || status === state.ordersFilter
        || (state.ordersFilter === 'preparing' && status === 'confirmed')
        || (state.ordersFilter === 'ready' && status === 'out_for_delivery');
      card.hidden = !matches;
    });
  },
  theme() {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; store.set('mr_theme', t);
    renderChrome();
    const admGlyph = $('.adm-theme-glyph');
    if (admGlyph) admGlyph.innerHTML = t === 'dark' ? '&#9788;' : '&#9790;';
  },
  close() { $('#dialog').close(); },
  logout() { setSession(null, null); toast('À bientôt !'); go('#/'); },
  cat(el) { state.filter.cat = el.dataset.id; renderGrid(); },
  async add(el) {
    if (!state.user) { state.next = location.hash; toast('Connectez-vous pour commander'); return go('#/login'); }
    if (el.dataset.busy === '1') return;
    el.dataset.busy = '1';
    el.disabled = true;
    try {
      const body = el.dataset.menu ? { menu_id: Number(el.dataset.menu) } : { item_id: Number(el.dataset.item) };
      state.cart = await api('POST', '/cart/lines?type=' + state.orderType, body);
      renderChrome();
      toast('Ajouté au panier');
    } finally {
      delete el.dataset.busy;
      el.disabled = false;
    }
  },
  async fav(el) {
    const id = Number(el.dataset.id); const on = state.favorites.has(id);
    await api(on ? 'DELETE' : 'PUT', '/favorites/' + id);
    on ? state.favorites.delete(id) : state.favorites.add(id);
    if (location.hash.startsWith('#/favorites')) {
      toast(on ? 'Retiré des favoris' : 'Ajouté aux favoris');
      return viewFavorites();
    }
    renderGrid();
  },
  async qty(el) { state.cart = await api('PATCH', `/cart/lines/${el.dataset.id}?type=${state.orderType}`, { qty: Number(el.dataset.qty) }); viewCart(); },
  async 'clear-cart'() { if (confirmDel('Vider tout le panier ?')) { await api('DELETE', '/cart'); await refreshCart(); viewCart(); } },
  async 'promo-off'() { await api('DELETE', '/cart/promo'); viewCart(); },
  otype(el) { state.orderType = el.value; store.set('mr_type', el.value); viewCart(); },
  async reorder(el) {
    const r = await api('POST', `/orders/${el.dataset.id}/reorder`); state.cart = r.cart; renderChrome();
    toast(r.skipped ? `Panier rempli — ${r.skipped} article(s) indisponible(s) ignoré(s)` : 'Articles remis dans le panier'); go('#/cart');
  },
  async cancel(el) {
    if (!confirmDel('Annuler cette commande ?')) return;
    await api('POST', `/orders/${el.dataset.id}/cancel`); toast('Commande annulée'); viewOrder(el.dataset.id);
  },
  star(el) {
    const form = el.closest('form'); form.dataset.rating = el.dataset.n;
    $$('.stars button', form).forEach((b) => b.classList.toggle('on', Number(b.dataset.n) <= Number(el.dataset.n)));
  },
  // --- administration ---
  async 'stock-save'(el) {
    const input = $(`[data-stock-qty="${el.dataset.id}"]`);
    const threshold = $(`[data-stock-threshold="${el.dataset.id}"]`);
    await api('PATCH', `/admin/stock/items/${el.dataset.id}`, { quantity: input.value, low_stock_threshold: threshold.value });
    state.adminStockDrafts?.delete(Number(el.dataset.id));
    toast('Stock mis à jour');
    reloadAdmin();
  },
  'stock-filter'(el) {
    state.adminStockFilter = el.value;
    renderAdminStockTable();
  },
  async 'supplier-receive'(el) { if (confirm('Confirmer la réception ? La quantité sera ajoutée au stock physique.')) { await api('PATCH', `/admin/supplier-orders/${el.dataset.id}/status`, { status: 'received' }); toast('Réception enregistrée et stock mis à jour'); reloadAdmin(); } },
  async 'supplier-cancel'(el) { if (confirmDel('Annuler cette commande fournisseur ?')) { await api('PATCH', `/admin/supplier-orders/${el.dataset.id}/status`, { status: 'cancelled' }); toast('Commande fournisseur annulée'); reloadAdmin(); } },
  'ai-filter'(el) { state.aiRiskFilter = el.value; renderAdminAiRows(); },
  'ai-cat-filter'(el) { state.aiCategoryFilter = el.value; renderAdminAiRows(); },
  'ai-sort'(el) { state.aiSort = el.value; renderAdminAiRows(); },
  'ai-refresh'(el) { el.disabled = true; reloadAdmin(); },
  'sql-example'(el) {
    const ta = $('#text-sql-question');
    if (!ta) return;
    ta.value = el.dataset.question || '';
    $$('.adm-sql-example-btn').forEach((b) => b.classList.toggle('is-selected', b === el));
    ta.focus();
  },
  'sql-cycle-examples'() {
    state.sqlExampleSet = ((Number(state.sqlExampleSet || 0) + 1) % SQL_EXAMPLE_SETS.length);
    const list = $('#adm-sql-examples-list');
    if (!list) return;
    list.innerHTML = SQL_EXAMPLE_SETS[state.sqlExampleSet].map((q) => `<button type="button" class="adm-sql-example-btn" data-act="sql-example" data-question="${esc(q)}">${adminIcon('search', 'sm')}<span>${esc(q)}</span></button>`).join('');
  },
  'sql-tab'(el) {
    state.sqlActiveTab = el.dataset.tab || 'table';
    const target = $('#text-sql-results');
    if (target && state.lastSqlResult) renderTextSqlResult(target, state.lastSqlResult, state.lastSqlResult.elapsedMs);
  },
  async 'sql-copy'() {
    const res = state.lastSqlResult;
    if (!res) return;
    const text = state.sqlActiveTab === 'sql'
      ? (res.generatedSql || '')
      : [res.columns.join('\t'), ...(res.rows || []).map((r) => res.columns.map((c) => r[c] ?? '').join('\t'))].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast(state.sqlActiveTab === 'sql' ? 'Requête SQL copiée' : 'Résultats copiés');
    } catch {
      toast('Copie impossible depuis ce navigateur', 'error');
    }
  },
  'sql-export'() {
    const res = state.lastSqlResult;
    if (!res || !res.rows?.length) return;
    const csvEscape = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const csv = [res.columns.map(csvEscape).join(','), ...res.rows.map((r) => res.columns.map((c) => csvEscape(r[c])).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mon-resto-sql-export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Export CSV téléchargé');
  },
  'admin-order'(el, e) { e.preventDefault(); return adminOrderDialog(el.dataset.id); },
  async 'history-retry'(el) { return fetchOrderHistory(el.closest('.order-history'), el.dataset.scope); },
  async status(el) { await api('PATCH', `/admin/orders/${el.dataset.id}/status`, { status: el.dataset.to }); toast('Statut mis à jour'); reloadAdmin(); },
  'item-edit'(el) { itemForm(el.dataset.id); },
  'items-cat-filter'(el) { state.adminItemsCat = el.value; state.adminItemsPage = 1; renderAdminItemsContent(); },
  'items-avail-filter'(el) { state.adminItemsAvail = el.value; state.adminItemsPage = 1; renderAdminItemsContent(); },
  'items-view'(el) {
    state.adminItemsView = el.dataset.view || 'list';
    $$('.adm-view-btn').forEach((b) => {
      const on = b.dataset.view === state.adminItemsView;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderAdminItemsContent();
  },
  'items-page'(el) {
    const p = Number(el.dataset.page);
    if (!Number.isFinite(p) || p < 1) return;
    state.adminItemsPage = p;
    renderAdminItemsContent();
  },
  'items-select'(el) {
    const id = Number(el.dataset.id);
    const set = state.adminItemsSelected || (state.adminItemsSelected = new Set());
    if (el.checked) set.add(id); else set.delete(id);
  },
  'items-select-all'(el) {
    const set = state.adminItemsSelected || (state.adminItemsSelected = new Set());
    $$('[data-act="items-select"]').forEach((cb) => {
      cb.checked = el.checked;
      const id = Number(cb.dataset.id);
      if (el.checked) set.add(id); else set.delete(id);
    });
  },
  'cust-activity-filter'(el) { state.adminCustActivity = el.value; renderAdminCustomersTable(); },
  'cust-tier-filter'(el) { state.adminCustTier = el.value; renderAdminCustomersTable(); },
  'cust-export'() {
    const rows = filterAdminCustomers(state.adminCustomersCache || []);
    if (!rows.length) return toast('Aucun client à exporter', 'error');
    const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const header = ['Client', 'Email', 'Téléphone', 'Commandes', 'Points de fidélité', 'Niveau', 'Inscrit le'];
    const lines = rows.map((u) => [u.name, u.email, u.phone || '', u.orders, u.points, u.tier || 'Bronze', fmtDate(u.created_at)].map(csvEsc).join(','));
    const csv = '\uFEFF' + [header.map(csvEsc).join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mon-resto-clients.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Export CSV téléchargé');
  },
  'cust-view'(el) {
    const user = (state.adminCustomersCache || []).find((u) => u.id === Number(el.dataset.id));
    if (!user) return;
    el.closest('details')?.removeAttribute('open');
    const d = $('#dialog');
    d.setAttribute('aria-labelledby', 'dlg-cust-title');
    d.innerHTML = `<header class="admin-dialog-heading"><span class="admin-section-kicker">Fiche client</span><h2 id="dlg-cust-title">${esc(user.name)}</h2><p>Inscrit le ${esc(fmtDate(user.created_at))}</p></header>
      <dl class="adm-cust-modal-dl">
        <div><dt>Email</dt><dd>${esc(user.email || '—')}</dd></div>
        <div><dt>Téléphone</dt><dd>${esc(user.phone || '—')}</dd></div>
        <div><dt>Commandes</dt><dd>${user.orders}</dd></div>
        <div><dt>Fidélité</dt><dd>${user.points} pts (${esc(user.tier || 'Bronze')})</dd></div>
      </dl>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn secondary" data-act="close">Fermer</button></div>`;
    if (!d.open) d.showModal();
  },
  async 'cust-copy-email'(el) {
    el.closest('details')?.removeAttribute('open');
    try {
      await navigator.clipboard.writeText(el.dataset.email || '');
      toast('Email copié');
    } catch {
      toast('Copie impossible depuis ce navigateur', 'error');
    }
  },
  async 'item-del'(el) { if (confirmDel('Supprimer cet article ? Il sera aussi retiré des menus et paniers.')) { await api('DELETE', '/admin/items/' + el.dataset.id); reloadAdmin(); } },
  async avail(el) { await api('PATCH', `/admin/items/${el.dataset.id}/availability`, { available: el.checked }); toast(el.checked ? 'Article disponible' : 'Article marqué épuisé'); reloadAdmin(); },
  'cat-edit'(el) { categoryForm(el.dataset.id); },
  'cat-filter'(el) { state.adminCatFilter = el.value; renderAdminCategoriesContent(); },
  'cat-view'(el) {
    state.adminCatView = el.dataset.view || 'grid';
    $$('.adm-cat-view-btn').forEach((b) => {
      const on = b.dataset.view === state.adminCatView;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderAdminCategoriesContent();
  },
  async 'cat-del'(el) { if (confirmDel('Supprimer cette catégorie ?')) { await api('DELETE', '/admin/categories/' + el.dataset.id); toast('Catégorie supprimée'); reloadAdmin(); } },
  'menu-edit'(el) { menuForm(el.dataset.id); },
  'menus-status-filter'(el) { state.adminMenusStatus = el.value; renderAdminMenusContent(); },
  'menus-view'(el) {
    state.adminMenusView = el.dataset.view || 'grid';
    $$('.adm-menus-view-btn').forEach((b) => {
      const on = b.dataset.view === state.adminMenusView;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderAdminMenusContent();
  },
  async 'menu-del'(el) { if (confirmDel('Supprimer ce menu ?')) { await api('DELETE', '/admin/menus/' + el.dataset.id); reloadAdmin(); } },
  'promo-edit'(el) { promoForm(el.dataset.code); },
  'promos-status-filter'(el) { state.adminPromosStatus = el.value; renderAdminPromosContent(); },
  'promos-view'(el) {
    state.adminPromosView = el.dataset.view || 'grid';
    $$('.adm-promos-view-btn').forEach((b) => {
      const on = b.dataset.view === state.adminPromosView;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderAdminPromosContent();
  },
  async 'promo-copy'(el) {
    el.closest('details')?.removeAttribute('open');
    try {
      await navigator.clipboard.writeText(el.dataset.code || '');
      toast('Code promotionnel copié');
    } catch {
      toast('Copie impossible depuis ce navigateur', 'error');
    }
  },
  async 'promo-del'(el) { if (confirmDel('Supprimer ce code promo ?')) { await api('DELETE', '/admin/promos/' + encodeURIComponent(el.dataset.code)); reloadAdmin(); } },
  'admin-filter'(el) {
    state.adminStatus = el.value;
    state.adminOrdersPage = 1;
    if ($('#adm-orders-slot')) renderAdminOrdersContent();
    else reloadAdmin();
  },
  'admin-orders-page'(el) {
    const p = Number(el.dataset.page);
    if (!Number.isFinite(p) || p < 1) return;
    state.adminOrdersPage = p;
    renderAdminOrdersContent();
  },
  'toggle-password'(el) {
    const targetId = el.dataset.target;
    const input = targetId ? document.getElementById(targetId) : (el.closest('.profile-pw-wrap, .login-input-wrap, .reg-input-wrap')?.querySelector('input') || $('#password'));
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    el.setAttribute('aria-pressed', String(show));
    el.setAttribute('aria-label', show ? 'Masquer la saisie' : 'Afficher la saisie');
    const eye = el.querySelector('.icon-eye');
    const eyeOff = el.querySelector('.icon-eye-off');
    if (eye) eye.hidden = show;
    if (eyeOff) eyeOff.hidden = !show;
  },
  'forgot-password'(_el, e) {
    e?.preventDefault();
    toast('Contactez le restaurant ou votre administrateur pour réinitialiser votre mot de passe.');
  },
  'oauth-info'(el) {
    toast(`La connexion via ${el.dataset.provider || 'ce service'} n’est pas encore activée.`);
  },
  'admin-sidebar-toggle'() {
    if (window.innerWidth <= 960) {
      document.body.dataset.adminDrawer = document.body.dataset.adminDrawer === 'open' ? 'closed' : 'open';
    } else {
      document.body.dataset.adminCollapsed = document.body.dataset.adminCollapsed === 'true' ? 'false' : 'true';
    }
  },
  'admin-sidebar-close'() {
    document.body.dataset.adminDrawer = 'closed';
  },
  'admin-user-menu'(el, e) {
    e?.stopPropagation();
    const wrap = el.closest('.admin-user-dropdown');
    const menu = wrap?.querySelector('.admin-user-dropdown__menu');
    if (!menu) return;
    const isOpen = !menu.hidden;
    menu.hidden = isOpen;
    el.setAttribute('aria-expanded', String(!isOpen));
  },
};

function closeAdminUserMenu(restoreFocus = false) {
  const wrap = $('.admin-user-dropdown');
  if (!wrap) return;
  const menu = wrap.querySelector('.admin-user-dropdown__menu');
  const trigger = wrap.querySelector('.admin-user-dropdown__trigger');
  if (menu && !menu.hidden) {
    menu.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger?.focus();
  }
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.admin-user-dropdown')) closeAdminUserMenu(false);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAdminUserMenu(true);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('[role="button"][data-act="toggle-password"]');
  if (!el) return;
  e.preventDefault();
  actions['toggle-password'](el);
});

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'radio' && el.type !== 'checkbox')) return;
  if (el.tagName === 'INPUT') return; // radios et cases : gérés par l'évènement « change »
  const fn = actions[el.dataset.act]; if (!fn) return;
  try { await fn(el, e); } catch (err) { fail(err); }
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  try {
    if (t.id === 'veg') { state.filter.veg = t.checked; renderGrid(); }
    else if (t.id === 'catalog-sort') renderGrid();
    else if (t.id === 'fav-sort') { state.favSort = t.value; renderFavoritesGrid(); }
    else if (t.dataset.act && (t.tagName === 'SELECT' || t.tagName === 'INPUT') && actions[t.dataset.act]) await actions[t.dataset.act](t, e);
    else if (t.closest('form[data-form="checkout"]')) {
      if (t.name === 'order_type') {
        state.orderType = t.value; store.set('mr_type', t.value);
        state.cart = await api('GET', '/cart?type=' + state.orderType); renderChrome();
      }
      paintCheckout();
    }
  } catch (err) { fail(err); }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') { state.filter.q = t.value; renderGrid(); }
  else if (t.id === 'admin-orders-search') { state.adminOrdersQuery = t.value; state.adminOrdersPage = 1; renderAdminOrdersContent(); }
  else if (t.id === 'admin-stock-search') { state.adminStockQuery = t.value; renderAdminStockTable(); }
  else if (t.id === 'admin-ai-search') { state.aiSearchQuery = t.value; renderAdminAiRows(); }
  else if (t.id === 'admin-items-search') { state.adminItemsQuery = t.value; state.adminItemsPage = 1; renderAdminItemsContent(); }
  else if (t.id === 'admin-customers-search') { state.adminCustQuery = t.value; renderAdminCustomersTable(); }
  else if (t.id === 'admin-cat-search') { state.adminCatQuery = t.value; renderAdminCategoriesContent(); }
  else if (t.id === 'admin-menus-search') { state.adminMenusQuery = t.value; renderAdminMenusContent(); }
  else if (t.id === 'admin-promos-search') { state.adminPromosQuery = t.value; renderAdminPromosContent(); }
  else if (t.dataset.stockQty || t.dataset.stockThreshold) {
    const id = Number(t.dataset.stockQty || t.dataset.stockThreshold);
    const drafts = state.adminStockDrafts || (state.adminStockDrafts = new Map());
    const cur = drafts.get(id) || {};
    if (t.dataset.stockQty) cur.quantity = t.value;
    if (t.dataset.stockThreshold) cur.low_stock_threshold = t.value;
    drafts.set(id, cur);
    t.classList.add('is-dirty');
    t.closest('tr')?.classList.add('is-dirty');
  }
  else if (t.id === 'cnum') t.value = t.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
  else if (t.id === 'cexp') { const d = t.value.replace(/\D/g, '').slice(0, 4); t.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; }
});

// ======================= Formulaires (soumission) =======================
const showError = (id, msg) => { const box = $('#' + id); if (box) { box.innerHTML = `<div class="error-box" role="alert">${esc(msg)}</div>`; box.scrollIntoView({ block: 'center' }); } else toast(msg, 'error'); };

const forms = {
  async textToSql(f) {
    const result = $('#text-sql-results'); const error = $('#text-sql-error');
    const btn = f.querySelector('#sql-submit-btn');
    const lbl = btn?.querySelector('.adm-sql-submit-label');
    error.innerHTML = '';
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = 'Génération de la requête en cours...';
    result.innerHTML = '<section class="admin-panel adm-sql-results-card"><p class="muted" role="status">Génération et validation de la requête…</p></section>';
    const t0 = performance.now();
    try {
      const data = await api('POST', '/admin/ai/text-to-sql', { question: f.elements.question.value });
      state.sqlActiveTab = 'table';
      renderTextSqlResult(result, data, performance.now() - t0);
    } catch (err) {
      result.innerHTML = '';
      error.innerHTML = `<div class="error-box" role="alert">${esc(err.message)}</div>`;
    } finally {
      if (btn) btn.disabled = false;
      if (lbl) lbl.textContent = 'Générer la requête et afficher les résultats';
    }
  },
  async supplySettings(f) {
    const data = new FormData(f);
    const btn = f.querySelector('.adm-supply-save-btn');
    const lbl = btn?.querySelector('.adm-supply-save-label');
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = 'Enregistrement…';
    try {
      await api('PUT', `/admin/supply/items/${data.get('item_id')}`, {
        lead_time_days: data.get('lead_time_days') || null,
        is_promotion: data.get('is_promotion') === '' ? null : data.get('is_promotion') === '1',
      });
      toast('Informations enregistrées');
      reloadAdmin();
    } finally {
      if (btn) btn.disabled = false;
      if (lbl) lbl.textContent = 'Enregistrer';
    }
  },
  async supplierOrder(f) {
    const data = new FormData(f);
    await api('POST', '/admin/supplier-orders', {
      item_id: data.get('item_id'), quantity: data.get('quantity'), expected_at: data.get('expected_at') || null,
    });
    toast('Commande fournisseur enregistrée'); reloadAdmin();
  },
  async login(f) {
    const btn = f.querySelector('#login-submit');
    const label = btn?.querySelector('.login-submit-label');
    const errBox = $('#form-error');
    if (errBox) errBox.innerHTML = '';
    if (btn) { btn.disabled = true; btn.classList.add('is-loading'); }
    if (label) label.textContent = 'Connexion…';
    try {
      await afterLogin(await api('POST', '/auth/login', { email: f.elements.email.value, password: f.elements.password.value }));
    } finally {
      if (btn) { btn.disabled = false; btn.classList.remove('is-loading'); }
      if (label) label.textContent = 'Se connecter';
    }
  },
  async register(f) {
    const btn = f.querySelector('#reg-submit');
    const label = btn?.querySelector('.reg-submit-label');
    const errBox = $('#form-error');
    if (errBox) errBox.innerHTML = '';
    if (btn) { btn.disabled = true; btn.classList.add('is-loading'); }
    if (label) label.textContent = 'Création…';
    try {
      await afterLogin(await api('POST', '/auth/register', { name: f.elements.name.value, email: f.elements.email.value, password: f.elements.password.value }));
    } finally {
      if (btn) { btn.disabled = false; btn.classList.remove('is-loading'); }
      if (label) label.textContent = 'Créer mon compte';
    }
  },
  async promo(f) {
    try { state.cart = await api('PUT', '/cart/promo?type=' + state.orderType, { code: f.elements.code.value }); toast('Code promo appliqué'); viewCart(); }
    catch (err) { fail(err); }
  },
  async profile(f) {
    const btn = f.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      state.user = await api('PUT', '/me', { name: f.elements.name.value, phone: f.elements.phone.value, address: f.elements.address.value });
      $('#form-error').innerHTML = '';
      renderChrome();
      toast('Profil enregistré');
    } finally {
      if (btn) btn.disabled = false;
    }
  },
  async password(f) {
    const btn = f.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await api('PUT', '/me/password', { current: f.elements.current.value, next: f.elements.next.value });
      f.reset();
      $('#pw-error').innerHTML = '';
      toast('Mot de passe modifié');
    } finally {
      if (btn) btn.disabled = false;
    }
  },
  async review(f) {
    const rating = Number(f.dataset.rating);
    if (!rating) throw new Error('Choisissez une note de 1 à 5 étoiles');
    await api('POST', `/orders/${f.dataset.id}/review`, { rating, comment: f.elements.comment.value }); toast('Merci pour votre avis !'); viewOrder(f.dataset.id);
  },
  async complaint(f) {
    const result = await api('POST', `/orders/${f.dataset.id}/complaints`, {
      category: f.elements.category.value,
      description: f.elements.description.value,
    });
    const section = f.closest('[data-complaint-section]');
    if (section) section.innerHTML = `<h2>Réclamation envoyée</h2><p role="status">Votre réclamation « ${esc(result.category)} » est ${esc(result.status.toLowerCase())}.</p>`;
    toast('Votre réclamation a été envoyée.');
  },
  async checkout(f) {
    const fd = Object.fromEntries(new FormData(f));
    const body = { order_type: fd.order_type, payment_method: fd.payment_method, phone: fd.phone, address: fd.address, note: fd.note };
    if (fd.payment_method === 'card') body.card = { number: fd.number, expiry: fd.expiry, cvv: fd.cvv };
    const btn = $('#pay-btn'); btn.disabled = true;
    try {
      const o = await api('POST', '/orders', body);
      state.cart = null; await refreshCart(); renderChrome();
      toast(`Commande n° ${o.id} enregistrée. Merci !`); go('#/orders/' + o.id);
    } finally { btn.disabled = false; }
  },
};
const errorTarget = { login: 'form-error', register: 'form-error', checkout: 'form-error', profile: 'form-error', password: 'pw-error' };

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  try { await forms[f.dataset.form](f); } catch (err) {
    const target = errorTarget[f.dataset.form];
    if (target) showError(target, err.message); else toast(err.message, 'error');
  }
});

// ======================= Routeur =======================
async function route() {
  clearInterval(state.timer);
  const parts = (location.hash || '#/').slice(1).split('?')[0].split('/').filter(Boolean);
  const [page, arg] = parts;
  document.body.dataset.page = page || 'home';
  renderChrome();
  const access = accessPolicy.decisionFor(page || '', state.user?.role);
  if (!access.allowed) {
    if (access.remember) state.next = location.hash;
    return go(access.redirect);
  }
  window.scrollTo(0, 0);
  try {
    if (!page) await viewMenu();
    else if (page === 'login' || page === 'register') viewAuth(page);
    else if (page === 'cart') await viewCart();
    else if (page === 'checkout') await viewCheckout();
    else if (page === 'orders') await (arg ? viewOrder(arg) : viewOrders());
    else if (page === 'profile') await viewProfile();
    else if (page === 'favorites') await viewFavorites();
    else if (page === 'admin') await viewAdmin(arg);
    else view('<div class="empty"><div class="big">🤷</div><h2>Page introuvable</h2><a class="btn" href="#/">Retour à la carte</a></div>', 'Introuvable');
  } catch (err) {
    view(`<div class="empty"><div class="big">⚠️</div><h2>Impossible d'afficher cette page</h2><p>${esc(err.message)}</p><button class="btn" data-act="retry">Réessayer</button></div>`);
  }
  $('#view').focus({ preventScroll: true });
}
actions.retry = () => route();
window.addEventListener('hashchange', route);

(async function init() {
  document.documentElement.dataset.theme = store.get('mr_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  try {
    [state.config, state.categories] = await Promise.all([api('GET', '/config'), api('GET', '/categories')]);
    if (state.token) {
      state.user = await api('GET', '/auth/session');
      if (state.user.role === 'customer') await Promise.all([refreshCart(), loadFavorites()]);
    }
  } catch { /* session expirée : api() a déjà redirigé vers la connexion */ }
  renderChrome();
  route();
})();
