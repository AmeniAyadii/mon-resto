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
  filter: { cat: '', q: '', veg: false }, timer: null, next: null,
};

const money = (c) => `${(c / 100).toFixed(2).replace('.', ',')} ${state.config.currency}`;
const toDate = (s) => new Date(String(s).replace(' ', 'T') + 'Z');
const fmtDate = (s) => toDate(s).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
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
  const link = (h, t) => `<a href="${h}" ${cur === h || (h !== '#/' && cur.startsWith(h)) ? 'aria-current="page"' : ''}>${t}</a>`;
  $('#nav').innerHTML = link('#/', 'La carte') + (u ? link('#/favorites', 'Favoris') + link('#/orders', 'Mes commandes') : '') + (u?.role === 'admin' ? link('#/admin', 'Administration') : '');
  $('#account').innerHTML = u
    ? `<a class="user-chip" href="#/profile" title="Mon profil">${esc(u.name.split(' ')[0])}</a>`
    : `<a class="user-chip" href="#/login">Connexion</a>`;
  const n = state.cart?.count || 0;
  const b = $('#cart-count'); b.textContent = n; b.hidden = !n;
}

function view(html, title) {
  $('#view').innerHTML = html;
  document.title = (title ? title + ' — ' : '') + 'mon-resto';
}
const loading = () => view('<p class="muted" role="status">Chargement…</p>');

// ======================= Éléments communs =======================
const tileClass = (id) => 't' + (Number(id) % 6);

const photo = (x) => x.image ? `<img src="${esc(x.image)}" alt="${esc(x.name)}" loading="lazy" onerror="this.remove()">` : '';

function dishCard(i) {
  const fav = state.favorites.has(i.id);
  return `<article class="dish ${i.available ? '' : 'soldout'}">
    <div class="tile ${tileClass(i.category_id)}"><span aria-hidden="true">${esc(i.emoji || '🍽️')}</span>${photo(i)}
      ${state.user ? `<button class="fav" data-act="fav" data-id="${i.id}" aria-pressed="${fav}" aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${esc(i.name)}">${fav ? '♥' : '♡'}</button>` : ''}</div>
    <div class="body">
      <h3>${esc(i.name)}</h3>
      <div>${i.vegetarian ? '<span class="badge">Végétarien</span>' : ''}${i.spicy ? '<span class="badge warn">Épicé</span>' : ''}</div>
      <p class="desc">${esc(i.description || '')}</p>
      <div class="foot"><span class="price">${money(i.price)}</span>
        ${i.available ? `<button class="btn small" data-act="add" data-item="${i.id}">Ajouter</button>` : '<span class="badge warn">Épuisé</span>'}</div>
    </div></article>`;
}

function receiptLines(t, { promo, orderType } = {}) {
  return `<div class="line"><span>Sous-total</span><span>${money(t.subtotal)}</span></div>
    ${t.discount ? `<div class="line discount"><span>Remise${promo ? ' (' + esc(promo) + ')' : ''}</span><span>− ${money(t.discount)}</span></div>` : ''}
    ${orderType === 'delivery' || t.delivery_fee ? `<div class="line"><span>Livraison</span><span>${t.delivery_fee ? money(t.delivery_fee) : 'Offerte'}</span></div>` : ''}
    <hr><div class="line total"><span>TOTAL</span><span>${money(t.total)}</span></div>
    <div class="line info"><span>dont TVA (${Math.round((state.config.tax_rate || 0) * 100)} %)</span><span>${money(t.tax)}</span></div>`;
}

// ======================= Authentification =======================
function viewAuth(mode) {
  const login = mode === 'login';
  view(`<div class="auth"><aside class="auth-side"><span class="eyebrow">mon-resto</span><h2>Une table, un clic,<br>des plats qui font plaisir.</h2>
      <ul><li>✔ Livraison ou retrait en 30 min</li><li>✔ Paiement sécurisé ou à la réception</li><li>✔ Points de fidélité à chaque commande</li></ul></aside>
    <div class="auth-form">
    <h1>${login ? 'Bon retour !' : 'Créer un compte'}</h1>
    <p class="muted">${login ? 'Connectez-vous pour commander et suivre vos commandes.' : 'Rejoignez-nous en quelques secondes.'}</p>
    <div id="form-error"></div>
    <form data-form="${mode}" novalidate>
      ${login ? '' : '<div class="field"><label for="name">Nom complet</label><input id="name" name="name" autocomplete="name" required></div>'}
      <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="password">Mot de passe</label><input id="password" name="password" type="password" autocomplete="${login ? 'current-password' : 'new-password'}" required>
        ${login ? '' : '<div class="hint">8 caractères minimum.</div>'}</div>
      <button class="btn block">${login ? 'Se connecter' : 'Créer mon compte'}</button>
    </form>
    <p class="small muted" style="margin-top:16px">${login
      ? 'Pas encore de compte ? <a href="#/register">Créez-en un</a>.<br>Démo : client@mon-resto.local / Client123! — admin@mon-resto.local / Admin123!'
      : 'Déjà inscrit ? <a href="#/login">Connectez-vous</a>.'}</p></div></div>`, login ? 'Connexion' : 'Inscription');
}

async function afterLogin(data) {
  setSession(data.token, data.user);
  await Promise.all([refreshCart(), loadFavorites()]);
  toast(`Bonjour ${data.user.name.split(' ')[0]} !`);
  const next = state.next; state.next = null;
  go(next || (data.user.role === 'admin' ? '#/admin' : '#/'));
}

async function refreshCart() {
  if (!state.token) return;
  try { state.cart = await api('GET', '/cart?type=' + state.orderType); renderChrome(); } catch { /* ignoré */ }
}
async function loadFavorites() {
  if (!state.token) return;
  try { state.favorites = new Set((await api('GET', '/favorites')).map((f) => f.id)); } catch { /* ignoré */ }
}

// ======================= La carte =======================
async function viewMenu() {
  loading();
  const [items, menus, reviews] = await Promise.all([api('GET', '/items'), api('GET', '/menus'), api('GET', '/reviews/summary')]);
  state.items = items; state.menus = menus;
  const cats = state.categories;
  view(`<section class="hero"><div class="hero-txt"><span class="eyebrow">Cuisine maison · Livraison &amp; retrait</span><h1>Savourez le meilleur,<br>livré chez vous.</h1>
      <p>Des produits frais, des recettes généreuses. Composez votre commande en quelques clics et payez en ligne ou à la réception.</p>
      <div class="row"><a class="btn" href="#grid">Voir la carte</a><span class="pill">⏱ 30 min</span><span class="pill">🛵 Dès 3 TND</span></div></div>
      ${reviews.count ? `<p class="rating" aria-label="Note moyenne ${reviews.average} sur 5">★ ${reviews.average} / 5 <span class="muted small">(${reviews.count} avis)</span></p>` : ''}</section>
    ${menus.length ? `<h2 class="section-title">Nos menus</h2><div class="grid" id="menus">${menus.map((m) => `
      <article class="menu-card">${m.image ? `<div class="menu-img">${photo(m)}</div>` : ''}<div class="row between"><h3 style="margin:0">${esc(m.emoji || '')} ${esc(m.name)}</h3><span class="price">${money(m.price)}</span></div>
        <p style="margin:0;font-size:.92rem">${esc(m.description || '')}</p>
        <ul>${m.items.map((x) => `<li>${x.qty > 1 ? x.qty + ' × ' : ''}${esc(x.name)}</li>`).join('')}</ul>
        <button class="btn small" data-act="add" data-menu="${m.id}" style="align-self:flex-start">Ajouter le menu</button></article>`).join('')}</div>` : ''}
    <h2 class="section-title">Explorer par catégorie</h2>
    <div class="cat-tiles">${cats.map((c) => `<button class="cat-tile" data-act="cat" data-id="${c.id}">${photo(c)}<span><b>${esc(c.name)}</b><small>${c.item_count} plats</small></span></button>`).join('')}</div>
    <h2 class="section-title" id="carte">La carte</h2>
    <div class="toolbar"><input type="search" id="q" placeholder="Rechercher un plat…" aria-label="Rechercher un plat" value="${esc(state.filter.q)}">
      <label class="check"><input type="checkbox" id="veg" ${state.filter.veg ? 'checked' : ''}> Végétarien</label></div>
    <div class="chips" role="group" aria-label="Catégories">
      <button class="chip" data-act="cat" data-id="" aria-pressed="${!state.filter.cat}">Tout</button>
      ${cats.map((c) => `<button class="chip" data-act="cat" data-id="${c.id}" aria-pressed="${String(state.filter.cat) === String(c.id)}">${esc(c.emoji || '')} ${esc(c.name)}</button>`).join('')}</div>
    <div class="grid" id="grid"></div>`, 'La carte');
  renderGrid();
}

function renderGrid() {
  const { cat, q, veg } = state.filter;
  const needle = q.trim().toLowerCase();
  const list = state.items.filter((i) => (!cat || String(i.category_id) === String(cat)) && (!veg || i.vegetarian)
    && (!needle || (i.name + ' ' + (i.description || '') + ' ' + i.category_name).toLowerCase().includes(needle)));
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
  const blocked = c.lines.some((l) => !l.available);
  view(`<div class="page-head"><h1>Mon panier</h1><button class="btn danger small" data-act="clear-cart">Vider le panier</button></div>
    <div class="two-col"><section class="card" aria-label="Articles du panier">
      ${c.lines.map((l) => `<div class="cart-line">
        <div class="thumb ${tileClass(l.item_id || l.menu_id)}" aria-hidden="true">${esc(l.emoji || '🍽️')}</div>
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
  $('#co-receipt').innerHTML = `<h2>Récapitulatif</h2><div class="sub">${state.orderType === 'delivery' ? 'Livraison' : 'À emporter'}</div>
    ${c.lines.map((l) => `<div class="line"><span>${l.qty} × ${esc(l.name)}</span><span>${money(l.line_total)}</span></div>`).join('')}<hr>
    ${receiptLines(c.totals, { promo: c.promo_code, orderType: state.orderType })}`;
  $('#pay-btn').textContent = card ? `Payer ${money(c.totals.total)}` : `Confirmer (${money(c.totals.total)} à la réception)`;
  $('#card-fields').hidden = !card;
  $('#addr-field').hidden = state.orderType !== 'delivery';
}

// ======================= Commandes (client) =======================
const orderSummary = (o) => (o.lines.map((l) => `${l.qty} × ${l.label}`).join(', '));

async function viewOrders() {
  loading();
  const orders = await api('GET', '/orders');
  if (!orders.length) return view('<div class="empty"><div class="big">🍽️</div><h2>Aucune commande pour le moment</h2><p>Votre historique apparaîtra ici.</p><a class="btn" href="#/">Voir la carte</a></div>', 'Mes commandes');
  view(`<div class="page-head"><h1>Mes commandes</h1></div><div class="stack">${orders.map((o) => `
    <article class="card order-card"><div class="row between"><strong>Commande n° ${o.id}</strong><span class="status ${o.status}">${STATUS[o.status]}</span></div>
      <div class="muted small">${fmtDate(o.created_at)} · ${o.order_type === 'delivery' ? 'Livraison' : 'À emporter'}</div>
      <div>${esc(orderSummary(o))}</div>
      <div class="row between"><span class="price">${money(o.total)}</span>
        <span class="row"><button class="btn secondary small" data-act="reorder" data-id="${o.id}">Commander à nouveau</button><a class="btn small" href="#/orders/${o.id}">Détails</a></span></div></article>`).join('')}</div>`, 'Mes commandes');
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
  const o = await api('GET', '/orders/' + id);
  const active = !['delivered', 'cancelled'].includes(o.status);
  view(`<div class="page-head"><div><a href="#/orders" class="small">← Mes commandes</a><h1>Commande n° ${o.id} <span class="status ${o.status}" style="vertical-align:middle">${STATUS[o.status]}</span></h1></div></div>
    <div class="two-col"><div class="stack"><section class="card"><h2>Suivi</h2>${trackHtml(o) || '<p class="muted">Cette commande a été annulée.</p>'}
        ${active ? '<p class="small muted">Cette page se met à jour automatiquement.</p>' : ''}</section>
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
      ${o.status === 'delivered' && o.points_earned ? `<p class="badge accent">+${o.points_earned} points de fidélité</p>` : ''}</div>
      <aside>${orderReceipt(o)}</aside></div>`, `Commande ${o.id}`);
  if (active) state.timer = setInterval(async () => {
    if (!location.hash.startsWith('#/orders/' + id)) return clearInterval(state.timer);
    try { const n = await api('GET', '/orders/' + id); if (n.status !== o.status) viewOrder(id); } catch { /* ignoré */ }
  }, 15000);
}

// ======================= Profil & favoris =======================
async function viewProfile() {
  const me = await api('GET', '/me'); state.user = me;
  const next = me.points < 200 ? { name: 'Argent', at: 200 } : me.points < 500 ? { name: 'Or', at: 500 } : null;
  view(`<div class="page-head"><h1>Mon profil</h1><button class="btn secondary small" data-act="logout">Se déconnecter</button></div>
    <div class="two-col"><div class="stack"><section class="card"><h2>Mes informations</h2><div id="form-error"></div>
      <form data-form="profile" novalidate><div class="form-grid">
        <div class="field"><label for="pname">Nom</label><input id="pname" name="name" value="${esc(me.name)}" required></div>
        <div class="field"><label for="pmail">Email</label><input id="pmail" value="${esc(me.email)}" disabled></div>
        <div class="field"><label for="pphone">Téléphone</label><input id="pphone" name="phone" value="${esc(me.phone || '')}" autocomplete="tel"></div>
        <div class="field"><label for="paddr">Adresse de livraison</label><input id="paddr" name="address" value="${esc(me.address || '')}" autocomplete="street-address"></div></div>
        <button class="btn">Enregistrer</button></form></section>
      <section class="card"><h2>Mot de passe</h2><div id="pw-error"></div><form data-form="password" novalidate><div class="form-grid">
        <div class="field"><label for="cur">Mot de passe actuel</label><input id="cur" name="current" type="password" autocomplete="current-password"></div>
        <div class="field"><label for="nxt">Nouveau mot de passe</label><input id="nxt" name="next" type="password" autocomplete="new-password"><div class="hint">8 caractères minimum.</div></div></div>
        <button class="btn secondary">Changer le mot de passe</button></form></section></div>
      <aside class="card"><h2>Fidélité</h2><p style="font-size:2rem;font-weight:800;margin:0">${me.points} <span class="muted" style="font-size:1rem">points</span></p>
        <p>Niveau <span class="badge accent">${esc(me.tier)}</span></p>
        <p class="muted small">1 point gagné par ${esc(state.config.currency)} dépensé, crédité quand la commande est terminée.${next ? ` Encore ${next.at - me.points} points pour le niveau ${next.name}.` : ''}</p>
        <a class="btn secondary block" href="#/orders">Voir mon historique</a></aside></div>`, 'Mon profil');
}

async function viewFavorites() {
  loading();
  const favs = await api('GET', '/favorites');
  state.favorites = new Set(favs.map((f) => f.id));
  state.items = state.items.length ? state.items : favs;
  view(`<div class="page-head"><h1>Mes favoris</h1></div>` + (favs.length
    ? `<div class="grid">${favs.map(dishCard).join('')}</div>`
    : '<div class="empty"><div class="big">♡</div><h2>Pas encore de favoris</h2><p>Touchez le cœur sur un plat pour le retrouver ici.</p><a class="btn" href="#/">Voir la carte</a></div>'), 'Favoris');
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
    case 'mult': return `<div class="field"><label>${esc(f.label)}</label><div style="max-height:220px;overflow:auto;border:1.5px solid var(--line);border-radius:10px;padding:8px">${f.options.map((o) => {
      const cur = (v || []).find((x) => String(x.item_id) === String(o.value));
      return `<div class="row between" style="padding:3px 0"><label class="check" style="margin:0"><input type="checkbox" data-mult="${f.name}" value="${esc(o.value)}" ${cur ? 'checked' : ''}> ${esc(o.label)}</label>
        <input type="number" min="1" max="10" value="${cur ? cur.qty : 1}" data-qty-for="${esc(o.value)}" aria-label="Quantité" style="width:70px;padding:4px 8px"></div>`;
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
  d.innerHTML = `<h2>${esc(title)}</h2><div id="dlg-error"></div><form id="dlg-form" novalidate>${fields.map((f) => fieldHtml(f, values[f.name])).join('')}
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="btn secondary" data-act="close">Annuler</button><button class="btn">${esc(submit)}</button></div></form>`;
  d.showModal();
  $('#dlg-form').onsubmit = async (e) => {
    e.preventDefault();
    try { await onSubmit(collect(fields, e.target)); d.close(); }
    catch (err) { $('#dlg-error').innerHTML = `<div class="error-box" role="alert">${esc(err.message)}</div>`; }
  };
}

// ======================= Administration =======================
const TABS = [['dashboard', 'Tableau de bord'], ['orders', 'Commandes'], ['items', 'Articles'], ['categories', 'Catégories'], ['menus', 'Menus'], ['promos', 'Promotions'], ['customers', 'Clients']];

async function viewAdmin(tab = 'dashboard') {
  if (state.user.role !== 'admin') return view('<div class="empty"><h2>Accès réservé</h2></div>');
  loading();
  const body = await ({ dashboard: adminDashboard, orders: adminOrders, items: adminItems, categories: adminCategories, menus: adminMenus, promos: adminPromos, customers: adminCustomers }[tab] || adminDashboard)();
  view(`<div class="page-head"><div><span class="eyebrow" style="color:var(--brand)">Espace gestion</span><h1>Tableau de bord</h1></div><span class="pill-admin">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div><nav class="tabs" aria-label="Sections">${TABS.map(([k, l]) => `<a href="#/admin/${k}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>${body}`, 'Administration');
}
const reloadAdmin = () => route();
const badges = (i) => `${i.vegetarian ? '<span class="badge">Végé</span>' : ''}${i.spicy ? '<span class="badge warn">Épicé</span>' : ''}`;

async function adminDashboard() {
  const s = await api('GET', '/admin/stats');
  const max = Math.max(1, ...s.last7.map((d) => d.revenue));
  return `<div class="kpis"><div class="kpi">Chiffre d'affaires<b>${money(s.revenue)}</b></div><div class="kpi">Commandes<b>${s.orders}</b></div>
    <div class="kpi">Aujourd'hui<b>${money(s.today.revenue)}</b><span class="muted small">${s.today.orders} commande(s)</span></div>
    <div class="kpi">Panier moyen<b>${money(s.average_basket)}</b></div><div class="kpi">Clients<b>${s.customers}</b></div>
    <div class="kpi">Note moyenne<b>${s.rating.count ? '★ ' + s.rating.average : '—'}</b><span class="muted small">${s.rating.count} avis</span></div></div>
    <div class="cols2"><section class="card"><h2>7 derniers jours</h2>${s.last7.length
      ? `<div class="bars">${s.last7.map((d) => `<div title="${money(d.revenue)}"><i style="height:${Math.round((d.revenue / max) * 100)}%"></i>${d.day.slice(5)}</div>`).join('')}</div>` : '<p class="muted">Pas encore de ventes sur la période.</p>'}</section>
      <section class="card"><h2>Plats les plus commandés</h2>${s.top_items.length ? `<table><tbody>${s.top_items.map((t) => `<tr><td>${esc(t.emoji || '')} ${esc(t.label)}</td><td class="right">${t.qty} ×</td><td class="right">${money(t.revenue)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Aucune commande.</p>'}</section></div>
    <section class="card" style="margin-top:20px"><h2>Commandes par statut</h2><div class="row">${s.by_status.map((b) => `<span class="status ${b.status}">${STATUS[b.status]} : ${b.n}</span>`).join('') || '<span class="muted">Aucune commande.</span>'}</div></section>`;
}

async function adminOrders() {
  const status = state.adminStatus || '';
  const orders = await api('GET', '/admin/orders' + (status ? '?status=' + status : ''));
  return `<div class="toolbar"><label for="ost" class="muted" style="margin:0">Statut</label><select id="ost" data-act="admin-filter" style="max-width:220px"><option value="">Tous</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === status ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="table-wrap"><table><thead><tr><th>N°</th><th>Client</th><th>Contenu</th><th>Type</th><th>Total</th><th>Paiement</th><th>Statut</th><th>Actions</th></tr></thead><tbody>
    ${orders.map((o) => `<tr><td><a href="#" data-act="admin-order" data-id="${o.id}">${o.id}</a><div class="muted small nowrap">${fmtDate(o.created_at)}</div></td><td>${esc(o.customer_name)}</td>
      <td class="small">${esc(orderSummary(o))}</td><td>${o.order_type === 'delivery' ? 'Livraison' : 'Emporter'}</td><td class="nowrap">${money(o.total)}</td>
      <td class="small">${o.payment_method === 'card' ? 'Carte' : 'Espèces'} · ${PAY[o.payment_status]}</td><td><span class="status ${o.status}">${STATUS[o.status]}</span></td>
      <td><div class="row">${(NEXT[o.status] || []).filter((n) => !(n === 'out_for_delivery' && o.order_type !== 'delivery')).map((n) => `<button class="btn small ${n === 'cancelled' ? 'danger' : ''}" data-act="status" data-id="${o.id}" data-to="${n}">${NEXT_LABEL[n]}</button>`).join('')}</div></td></tr>`).join('')
      || '<tr><td colspan="8" class="muted">Aucune commande.</td></tr>'}</tbody></table></div>`;
}

async function adminItems() {
  const [items, cats] = await Promise.all([api('GET', '/items'), api('GET', '/categories')]); state.categories = cats; state.items = items;
  return `<div class="toolbar"><button class="btn" data-act="item-edit">+ Nouvel article</button></div><div class="table-wrap"><table><thead><tr><th>Article</th><th>Catégorie</th><th>Prix</th><th>Disponible</th><th></th></tr></thead><tbody>
    ${items.map((i) => `<tr><td>${esc(i.emoji || '')} <strong>${esc(i.name)}</strong> ${badges(i)}</td><td>${esc(i.category_name)}</td><td class="nowrap">${money(i.price)}</td>
      <td><label class="check"><input type="checkbox" data-act="avail" data-id="${i.id}" ${i.available ? 'checked' : ''} aria-label="Disponible : ${esc(i.name)}"> ${i.available ? 'Oui' : 'Épuisé'}</label></td>
      <td><div class="row"><button class="btn secondary small" data-act="item-edit" data-id="${i.id}">Modifier</button><button class="btn danger small" data-act="item-del" data-id="${i.id}">Supprimer</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

async function adminCategories() {
  const cats = state.categories = await api('GET', '/categories');
  return `<div class="toolbar"><button class="btn" data-act="cat-edit">+ Nouvelle catégorie</button></div><div class="table-wrap"><table><thead><tr><th>Catégorie</th><th>Description</th><th>Articles</th><th>Ordre</th><th></th></tr></thead><tbody>
    ${cats.map((c) => `<tr><td>${esc(c.emoji || '')} <strong>${esc(c.name)}</strong></td><td>${esc(c.description || '')}</td><td>${c.item_count}</td><td>${c.position}</td>
      <td><div class="row"><button class="btn secondary small" data-act="cat-edit" data-id="${c.id}">Modifier</button><button class="btn danger small" data-act="cat-del" data-id="${c.id}">Supprimer</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

async function adminMenus() {
  const [menus, items] = await Promise.all([api('GET', '/admin/menus'), api('GET', '/items')]); state.menus = menus; state.items = items;
  return `<div class="toolbar"><button class="btn" data-act="menu-edit">+ Nouveau menu</button></div><div class="table-wrap"><table><thead><tr><th>Menu</th><th>Contenu</th><th>Prix</th><th>Actif</th><th></th></tr></thead><tbody>
    ${menus.map((m) => `<tr><td>${esc(m.emoji || '')} <strong>${esc(m.name)}</strong><div class="muted small">${esc(m.description || '')}</div></td><td class="small">${m.items.map((x) => `${x.qty > 1 ? x.qty + '× ' : ''}${esc(x.name)}`).join(', ')}</td>
      <td class="nowrap">${money(m.price)}</td><td>${m.active ? 'Oui' : 'Non'}</td>
      <td><div class="row"><button class="btn secondary small" data-act="menu-edit" data-id="${m.id}">Modifier</button><button class="btn danger small" data-act="menu-del" data-id="${m.id}">Supprimer</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

async function adminPromos() {
  state.promos = await api('GET', '/admin/promos');
  return `<div class="toolbar"><button class="btn" data-act="promo-edit">+ Nouveau code</button></div><div class="table-wrap"><table><thead><tr><th>Code</th><th>Remise</th><th>Minimum</th><th>Expire</th><th>Actif</th><th></th></tr></thead><tbody>
    ${state.promos.map((p) => `<tr><td><strong>${esc(p.code)}</strong></td><td>${p.type === 'percent' ? p.value + ' %' : money(p.value)}</td><td>${p.min_order ? money(p.min_order) : '—'}</td><td>${esc(p.expires_at || '—')}</td><td>${p.active ? 'Oui' : 'Non'}</td>
      <td><div class="row"><button class="btn secondary small" data-act="promo-edit" data-code="${esc(p.code)}">Modifier</button><button class="btn danger small" data-act="promo-del" data-code="${esc(p.code)}">Supprimer</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

async function adminCustomers() {
  const users = await api('GET', '/admin/users');
  return `<div class="table-wrap"><table><thead><tr><th>Client</th><th>Email</th><th>Téléphone</th><th>Commandes</th><th>Fidélité</th><th>Inscrit le</th></tr></thead><tbody>
    ${users.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone || '—')}</td><td>${u.orders}</td><td>${u.points} pts · ${esc(u.tier)}</td><td>${fmtDate(u.created_at)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Aucun client.</td></tr>'}</tbody></table></div>`;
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
  const o = await api('GET', '/orders/' + id);
  const d = $('#dialog');
  d.innerHTML = `${orderReceipt(o)}<p class="small muted" style="margin-top:12px">${esc(o.customer_name)} · ${esc(o.phone)}${o.address ? ' · ' + esc(o.address) : ''}${o.note ? '<br>Note : ' + esc(o.note) : ''}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn secondary" data-act="close">Fermer</button></div>`;
  d.showModal();
}

// ======================= Actions (clics) =======================
const confirmDel = (msg) => window.confirm(msg);
const actions = {
  theme() {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; store.set('mr_theme', t);
  },
  close() { $('#dialog').close(); },
  logout() { setSession(null, null); toast('À bientôt !'); go('#/'); },
  cat(el) { state.filter.cat = el.dataset.id; renderGrid(); },
  async add(el) {
    if (!state.user) { state.next = location.hash; toast('Connectez-vous pour commander'); return go('#/login'); }
    const body = el.dataset.menu ? { menu_id: Number(el.dataset.menu) } : { item_id: Number(el.dataset.item) };
    state.cart = await api('POST', '/cart/lines?type=' + state.orderType, body); renderChrome(); toast('Ajouté au panier');
  },
  async fav(el) {
    const id = Number(el.dataset.id); const on = state.favorites.has(id);
    await api(on ? 'DELETE' : 'PUT', '/favorites/' + id);
    on ? state.favorites.delete(id) : state.favorites.add(id);
    if (location.hash.startsWith('#/favorites')) return viewFavorites();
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
  'admin-order'(el, e) { e.preventDefault(); return adminOrderDialog(el.dataset.id); },
  async status(el) { await api('PATCH', `/admin/orders/${el.dataset.id}/status`, { status: el.dataset.to }); toast('Statut mis à jour'); reloadAdmin(); },
  'item-edit'(el) { itemForm(el.dataset.id); },
  async 'item-del'(el) { if (confirmDel('Supprimer cet article ? Il sera aussi retiré des menus et paniers.')) { await api('DELETE', '/admin/items/' + el.dataset.id); reloadAdmin(); } },
  async avail(el) { await api('PATCH', `/admin/items/${el.dataset.id}/availability`, { available: el.checked }); toast(el.checked ? 'Article disponible' : 'Article marqué épuisé'); reloadAdmin(); },
  'cat-edit'(el) { categoryForm(el.dataset.id); },
  async 'cat-del'(el) { if (confirmDel('Supprimer cette catégorie ?')) { await api('DELETE', '/admin/categories/' + el.dataset.id); toast('Catégorie supprimée'); reloadAdmin(); } },
  'menu-edit'(el) { menuForm(el.dataset.id); },
  async 'menu-del'(el) { if (confirmDel('Supprimer ce menu ?')) { await api('DELETE', '/admin/menus/' + el.dataset.id); reloadAdmin(); } },
  'promo-edit'(el) { promoForm(el.dataset.code); },
  async 'promo-del'(el) { if (confirmDel('Supprimer ce code promo ?')) { await api('DELETE', '/admin/promos/' + encodeURIComponent(el.dataset.code)); reloadAdmin(); } },
  'admin-filter'(el) { state.adminStatus = el.value; reloadAdmin(); },
};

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
  else if (t.id === 'cnum') t.value = t.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
  else if (t.id === 'cexp') { const d = t.value.replace(/\D/g, '').slice(0, 4); t.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; }
});

// ======================= Formulaires (soumission) =======================
const showError = (id, msg) => { const box = $('#' + id); if (box) { box.innerHTML = `<div class="error-box" role="alert">${esc(msg)}</div>`; box.scrollIntoView({ block: 'center' }); } else toast(msg, 'error'); };

const forms = {
  async login(f) { await afterLogin(await api('POST', '/auth/login', { email: f.elements.email.value, password: f.elements.password.value })); },
  async register(f) { await afterLogin(await api('POST', '/auth/register', { name: f.elements.name.value, email: f.elements.email.value, password: f.elements.password.value })); },
  async promo(f) {
    try { state.cart = await api('PUT', '/cart/promo?type=' + state.orderType, { code: f.elements.code.value }); toast('Code promo appliqué'); viewCart(); }
    catch (err) { fail(err); }
  },
  async profile(f) {
    state.user = await api('PUT', '/me', { name: f.elements.name.value, phone: f.elements.phone.value, address: f.elements.address.value }); renderChrome(); toast('Profil enregistré');
  },
  async password(f) {
    await api('PUT', '/me/password', { current: f.elements.current.value, next: f.elements.next.value }); f.reset(); $('#pw-error').innerHTML = ''; toast('Mot de passe modifié');
  },
  async review(f) {
    const rating = Number(f.dataset.rating);
    if (!rating) throw new Error('Choisissez une note de 1 à 5 étoiles');
    await api('POST', `/orders/${f.dataset.id}/review`, { rating, comment: f.elements.comment.value }); toast('Merci pour votre avis !'); viewOrder(f.dataset.id);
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
  try { await forms[f.dataset.form](f); } catch (err) { showError(errorTarget[f.dataset.form], err.message); }
});

// ======================= Routeur =======================
async function route() {
  clearInterval(state.timer);
  const parts = (location.hash || '#/').slice(1).split('?')[0].split('/').filter(Boolean);
  const [page, arg] = parts;
  renderChrome();
  if (['cart', 'checkout', 'orders', 'profile', 'favorites', 'admin'].includes(page) && !state.user) {
    state.next = location.hash; return go('#/login');
  }
  if ((page === 'login' || page === 'register') && state.user) return go('#/');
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
      state.user = await api('GET', '/me');
      await Promise.all([refreshCart(), loadFavorites()]);
    }
  } catch { /* session expirée : api() a déjà redirigé vers la connexion */ }
  renderChrome();
  route();
})();
