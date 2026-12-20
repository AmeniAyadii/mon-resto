'use strict';

const { test, expect, inspectTestDatabase, replayStockConsumption, captureEvidenceScreenshot } = require('./fixtures/isolated-app');
const { TEST_CATALOG } = require('./fixtures/test-data');

test('TEST-01 — Consulter le catalogue des produits', async ({ appPage: page }) => {
  const fixtureSnapshot = inspectTestDatabase((db) => ({
    categoryCount: db.prepare('SELECT COUNT(*) AS count FROM categories').get().count,
    itemCount: db.prepare('SELECT COUNT(*) AS count FROM items').get().count,
    menuCount: db.prepare('SELECT COUNT(*) AS count FROM menus').get().count,
    pizza: db.prepare('SELECT price,available FROM items WHERE name=?').get(TEST_CATALOG.items.pizza),
  }));
  expect(fixtureSnapshot).toMatchObject({
    categoryCount: TEST_CATALOG.categories.length, itemCount: 3, menuCount: 1,
    pizza: { price: TEST_CATALOG.prices.pizza, available: 1 },
  });

  const catalog = page.locator('#carte');
  await expect(catalog).toBeVisible();

  const categories = page.locator('.chips button[data-act="cat"]:not([data-id=""])');
  await expect(categories).toHaveCount(TEST_CATALOG.categories.length);
  for (const category of TEST_CATALOG.categories) await expect(categories.filter({ hasText: category })).toBeVisible();

  const pizza = page.locator('.dish').filter({ hasText: TEST_CATALOG.items.pizza });
  const vegetarian = page.locator('.dish').filter({ hasText: TEST_CATALOG.items.vegetarian });
  const nonVegetarian = page.locator('.dish').filter({ hasText: TEST_CATALOG.items.nonVegetarian });
  await expect(pizza).toBeVisible();
  await expect(pizza).toContainText('12,34 TND');
  await expect(vegetarian).toContainText('8,76 TND');
  await expect(nonVegetarian).toContainText('14,20 TND');

  const loadedImage = pizza.locator('.tile img');
  await expect(loadedImage).toBeVisible();
  await expect.poll(() => loadedImage.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
  const fallbackTile = vegetarian.locator('.tile');
  await expect(fallbackTile).toHaveClass(/image-fallback/);
  await expect(fallbackTile.locator('.dish-placeholder')).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Rechercher un plat' });
  await search.fill('Pizza Soleil');
  await expect(pizza).toBeVisible();
  await expect(vegetarian).toHaveCount(0);
  await expect(nonVegetarian).toHaveCount(0);

  await search.fill('');
  const pizzaCategory = catalog.locator('.chips button[data-act="cat"]').filter({ hasText: 'Pizzas E2E' });
  await pizzaCategory.click();
  await expect(pizza).toBeVisible();
  await expect(vegetarian).toHaveCount(0);
  await expect(nonVegetarian).toHaveCount(0);

  await catalog.locator('.chips button[data-act="cat"]').filter({ hasText: 'Tout' }).click();
  await catalog.locator('.carte-veg-toggle').click();
  await expect(page.getByRole('checkbox', { name: 'Végétarien' })).toBeChecked();
  await expect(pizza).toBeVisible();
  await expect(vegetarian).toBeVisible();
  await expect(nonVegetarian).toHaveCount(0);

  const menu = page.locator('#menus .menu-card').filter({ hasText: TEST_CATALOG.menu });
  await expect(menu).toBeVisible();
  await expect(menu).toContainText(TEST_CATALOG.items.pizza);
  await expect(menu).toContainText(TEST_CATALOG.items.vegetarian);
  await captureEvidenceScreenshot(page, 'catalogue-filtres-menu');
});

test('TEST-02 — Vérifier l’affichage des produits indisponibles', async ({ appPage: page }) => {
  const itemName = TEST_CATALOG.items.unavailable;
  const product = page.locator('.dish').filter({ hasText: itemName });

  await expect(product).toBeVisible();
  await expect(product.locator('.badge.out-stock')).toHaveText('Épuisé');
  const addButton = product.getByRole('button', { name: 'Rupture de stock' });
  await expect(addButton).toBeVisible();
  await expect(addButton).toHaveText('Épuisé');
  await expect(addButton).toBeDisabled();

  const register = await page.request.post('/api/auth/register', {
    data: { name: 'E2E Stock Test', email: 'stock-e2e@example.invalid', password: 'e2e-test-password-01' },
  });
  expect(register.status()).toBe(201);
  const { token } = await register.json();
  expect(typeof token).toBe('string');

  const itemsResponse = await page.request.get('/api/items');
  expect(itemsResponse.status()).toBe(200);
  const catalogItems = await itemsResponse.json();
  const unavailable = catalogItems.find((item) => item.name === itemName);
  expect(unavailable).toMatchObject({ available: false, stock_status: 'out', stock_quantity: 0, stock_reserved: 0 });
  const stockBefore = inspectTestDatabase((db) => db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(unavailable.id));
  expect(stockBefore).toEqual({ quantity: 0, reserved: 0 });

  const addAttempt = await page.request.post('/api/cart/lines', {
    headers: { Authorization: `Bearer ${token}` },
    data: { item_id: unavailable.id, qty: 1 },
  });
  expect(addAttempt.status()).toBe(409);

  const cartResponse = await page.request.get('/api/cart', {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(cartResponse.status()).toBe(200);
  const cart = await cartResponse.json();
  expect(cart.count).toBe(0);
  expect(cart.lines).toEqual([]);
  const stockAfter = inspectTestDatabase((db) => db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(unavailable.id));
  expect(stockAfter).toEqual(stockBefore);
  await captureEvidenceScreenshot(page, 'produit-epuise-catalogue');
});

test('TEST-03 — Ajouter un produit disponible au panier et gérer ses quantités', async ({ appPage: page }) => {
  const itemName = TEST_CATALOG.items.pizza;
  const [itemsResponse, configResponse] = await Promise.all([
    page.request.get('/api/items'),
    page.request.get('/api/config'),
  ]);
  expect(itemsResponse.status()).toBe(200);
  expect(configResponse.status()).toBe(200);
  const item = (await itemsResponse.json()).find((entry) => entry.name === itemName);
  const config = await configResponse.json();
  expect(item).toMatchObject({ available: true, price: TEST_CATALOG.prices.pizza });
  const before = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    payments: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
  }));
  expect(before).toMatchObject({ orders: 0, payments: 0, stock: { quantity: 20, reserved: 0 } });
  const money = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')} ${config.currency}`;

  await page.goto('/#/register');
  await page.getByLabel('Nom complet').fill('E2E Panier');
  await page.getByLabel('Email').fill('cart-e2e@example.invalid');
  await page.getByLabel('Mot de passe').fill('e2e-cart-password-01');
  await page.locator('form[data-form="register"] button').click();

  const product = page.locator('.dish').filter({ hasText: itemName });
  await expect(product).toBeVisible();
  await expect(product).toContainText(money(item.price));
  await product.locator('button.dish-add-btn').click();
  await expect(page.getByText('Ajouté au panier')).toBeVisible();
  await expect(page.locator('#cart-count')).toHaveText('1');

  await page.goto('/#/cart');
  await expect(page.getByRole('heading', { name: 'Votre panier' })).toBeVisible();
  const cartLine = page.locator('.cart-line').filter({ hasText: itemName });
  const quantity = page.getByRole('group', { name: `Quantité de ${itemName}` });
  const receipt = page.locator('.receipt');
  const expectReceipt = async (subtotal, deliveryFee) => {
    await expect(receipt.locator('.line').filter({ hasText: 'Sous-total' })).toContainText(money(subtotal));
    const deliveryLine = receipt.locator('.line:not(.info)').filter({ hasText: 'Livraison' });
    if (deliveryFee) await expect(deliveryLine).toContainText(money(deliveryFee));
    else await expect(deliveryLine).toHaveCount(0);
    await expect(receipt.locator('.line.total')).toContainText(money(subtotal + deliveryFee));
  };

  await expect(cartLine).toContainText(itemName);
  await expect(cartLine).toContainText(money(item.price));
  await expect(quantity).toContainText('1');
  await expectReceipt(item.price, 0);

  await page.locator('label:has(input[name="otype"][value="delivery"])').click();
  const feeFor = (subtotal) => subtotal > 0 && subtotal < config.free_delivery_from ? config.delivery_fee : 0;
  let subtotal = item.price;
  let fee = feeFor(subtotal);
  await expectReceipt(subtotal, fee);

  await quantity.getByRole('button', { name: 'Augmenter' }).click();
  subtotal = item.price * 2;
  fee = feeFor(subtotal);
  await expect(quantity).toContainText('2');
  await expect(page.locator('#cart-count')).toHaveText('2');
  await expect(cartLine).toContainText(money(subtotal));
  await expectReceipt(subtotal, fee);

  await quantity.getByRole('button', { name: 'Diminuer' }).click();
  subtotal = item.price;
  fee = feeFor(subtotal);
  await expect(quantity).toContainText('1');
  await expect(page.locator('#cart-count')).toHaveText('1');
  await expectReceipt(subtotal, fee);
  await captureEvidenceScreenshot(page, 'panier-quantite-prix-frais-total');

  await quantity.getByRole('button', { name: 'Diminuer' }).click();
  await expect(page.getByRole('heading', { name: 'Votre panier est vide' })).toBeVisible();
  await expect(page.locator('#cart-count')).toBeHidden();
  const after = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    payments: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
  }));
  expect(after).toEqual(before);
});

test('TEST-04 — Refuser la commande quand la quantité dépasse le stock disponible', async ({ appPage: page }) => {
  const itemName = TEST_CATALOG.items.pizza;
  const itemsResponse = await page.request.get('/api/items');
  expect(itemsResponse.status()).toBe(200);
  const item = (await itemsResponse.json()).find((entry) => entry.name === itemName);
  expect(item).toMatchObject({ available: true, stock_quantity: 2, stock_reserved: 0 });

  const before = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    payments: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
  }));
  expect(before).toMatchObject({ orders: 0, payments: 0, stock: { quantity: 2, reserved: 0 } });

  await page.goto('/#/register');
  await page.getByLabel('Nom complet').fill('E2E Stock Limite');
  await page.getByLabel('Email').fill('shortage-e2e@example.invalid');
  await page.getByLabel('Mot de passe').fill('e2e-shortage-password-01');
  await page.locator('form[data-form="register"] button').click();

  const product = page.locator('.dish').filter({ hasText: itemName });
  await expect(product).toBeVisible();
  await expect(product.locator('.badge.availability')).toHaveText('Disponible');
  await product.locator('button.dish-add-btn').click();
  await expect(page.getByText('Ajouté au panier')).toBeVisible();

  await page.goto('/#/cart');
  const quantity = page.getByRole('group', { name: `Quantité de ${itemName}` });
  await expect(quantity).toContainText('1');
  await quantity.getByRole('button', { name: 'Augmenter' }).click();
  await expect(quantity).toContainText('2');
  await quantity.getByRole('button', { name: 'Augmenter' }).click();
  await expect(quantity).toContainText('3');
  await expect(page.locator('.receipt .error-box')).toContainText(`${itemName} (disponible 2, demandé 3)`);
  await expect(page.getByRole('link', { name: 'Passer à la caisse' })).toHaveAttribute('aria-disabled', 'true');

  // Bypassing the disabled cart link still reaches server-side validation on order submission.
  await page.goto('/#/checkout');
  await expect(page.locator('#pay-btn')).toBeVisible();
  await page.locator('input[name="phone"]').fill('+216 20 000 001');
  await page.locator('#cnum').fill('4242 4242 4242 4242');
  await page.locator('#cexp').fill('12/39');
  await page.locator('#ccvv').fill('123');
  const orderResponsePromise = page.waitForResponse((response) => {
    const request = response.request();
    return new URL(response.url()).pathname === '/api/orders' && request.method() === 'POST';
  });
  await page.locator('#pay-btn').click();
  const orderResponse = await orderResponsePromise;
  expect(orderResponse.status()).toBe(409);
  await expect(page.locator('#form-error [role="alert"]')).toContainText('Stock indisponible');
  await expect(page.locator('#form-error [role="alert"]')).toContainText(itemName);
  await captureEvidenceScreenshot(page, 'commande-refusee-stock-insuffisant');

  const after = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    payments: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
  }));
  expect(after).toEqual(before);

  const token = await page.evaluate(() => localStorage.getItem('mr_token'));
  expect(typeof token).toBe('string');
  const cartResponse = await page.request.get('/api/cart', { headers: { Authorization: `Bearer ${token}` } });
  expect(cartResponse.status()).toBe(200);
  const cart = await cartResponse.json();
  expect(cart.count).toBe(3);
  expect(cart.stock_sufficient).toBe(false);
  expect(cart.stock_insufficiencies).toContainEqual(expect.objectContaining({
    name: itemName, needed: 3, available: 2,
  }));

  await page.goto('/#/cart');
  await expect(page.getByRole('group', { name: `Quantité de ${itemName}` })).toContainText('3');
  await expect(page.locator('.receipt .error-box')).toContainText('disponible 2, demandé 3');
});

test('TEST-05 — Paiement accepté, consommation unique du stock et panier vidé', async ({ appPage: page }) => {
  const itemName = TEST_CATALOG.items.pizza;
  const [itemsResponse, configResponse] = await Promise.all([
    page.request.get('/api/items'), page.request.get('/api/config'),
  ]);
  expect(itemsResponse.status()).toBe(200);
  expect(configResponse.status()).toBe(200);
  const item = (await itemsResponse.json()).find((entry) => entry.name === itemName);
  const config = await configResponse.json();
  const money = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')} ${config.currency}`;
  expect(item).toMatchObject({ available: true, stock_quantity: 2, stock_reserved: 0 });

  const before = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    payments: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
  }));
  expect(before).toMatchObject({ orders: 0, payments: 0, stock: { quantity: 2, reserved: 0 } });

  await page.goto('/#/register');
  await page.getByLabel('Nom complet').fill('E2E Paiement Accepté');
  await page.getByLabel('Email').fill('paid-e2e@example.invalid');
  await page.getByLabel('Mot de passe').fill('e2e-paid-password-01');
  await page.locator('form[data-form="register"] button').click();

  const product = page.locator('.dish').filter({ hasText: itemName });
  await expect(product).toBeVisible();
  await expect(product).toContainText(money(item.price));
  await product.locator('button.dish-add-btn').click();
  await expect(page.getByText('Ajouté au panier')).toBeVisible();
  await expect(page.locator('#cart-count')).toHaveText('1');

  await page.goto('/#/cart');
  const line = page.locator('.cart-line').filter({ hasText: itemName });
  await expect(line).toContainText(itemName);
  await expect(line).toContainText(money(item.price));
  await expect(page.getByRole('group', { name: `Quantité de ${itemName}` })).toContainText('1');

  await page.goto('/#/checkout');
  await expect(page.locator('#pay-btn')).toBeVisible();
  await page.locator('label:has(input[name="payment_method"][value="card"])').click();
  await page.locator('input[name="phone"]').fill('+216 20 000 002');
  await page.locator('#cnum').fill('4242 4242 4242 4242');
  await page.locator('#cexp').fill('12/39');
  await page.locator('#ccvv').fill('123');

  const orderResponsePromise = page.waitForResponse((response) => {
    return new URL(response.url()).pathname === '/api/orders' && response.request().method() === 'POST';
  });
  await page.locator('#pay-btn').click();
  const orderResponse = await orderResponsePromise;
  expect(orderResponse.status()).toBe(201);
  const createdOrder = await orderResponse.json();
  await page.waitForURL((url) => url.hash === `#/orders/${createdOrder.id}`);

  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`Commande n° ${createdOrder.id}`) })).toBeVisible();
  await expect(page.locator('.receipt')).toContainText('Statut du paiement');
  await expect(page.locator('.receipt')).toContainText('Payée');
  await expect(page.locator('.receipt')).toContainText(itemName);
  await expect(page.locator('#cart-count')).toBeHidden();
  await captureEvidenceScreenshot(page, 'commande-payee-stock-consomme');

  const token = await page.evaluate(() => localStorage.getItem('mr_token'));
  expect(typeof token).toBe('string');
  const cartResponse = await page.request.get('/api/cart', { headers: { Authorization: `Bearer ${token}` } });
  expect(cartResponse.status()).toBe(200);
  const cart = await cartResponse.json();
  expect(cart.count).toBe(0);
  expect(cart.lines).toEqual([]);

  const paidSnapshot = inspectTestDatabase((db) => {
    const order = db.prepare('SELECT id,status,payment_status,total,subtotal FROM orders').get();
    const payment = db.prepare('SELECT id,order_id,method,status,amount,card_last4 FROM payments').get();
    const line = db.prepare('SELECT order_id,item_id,qty,unit_price,line_total FROM order_lines').get();
    const stock = db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id);
    const reservation = db.prepare('SELECT order_id,item_id,quantity,status FROM stock_reservations').get();
    const receipt = db.prepare('SELECT order_id,status FROM stock_receipts').get();
    const movements = db.prepare(`SELECT type,COUNT(*) AS count,SUM(quantity) AS quantity
      FROM stock_movements WHERE order_id=? GROUP BY type ORDER BY type`).all(createdOrder.id);
    return {
      orderCount: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
      paymentCount: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
      order, payment, line, stock, reservation, receipt, movements,
    };
  });
  expect(paidSnapshot).toMatchObject({
    orderCount: 1,
    paymentCount: 1,
    order: { id: createdOrder.id, status: 'pending', payment_status: 'paid', subtotal: item.price, total: item.price },
    payment: { order_id: createdOrder.id, method: 'card', status: 'paid', amount: item.price, card_last4: '4242' },
    line: { order_id: createdOrder.id, item_id: item.id, qty: 1, unit_price: item.price, line_total: item.price },
    stock: { quantity: 1, reserved: 0 },
    reservation: { order_id: createdOrder.id, item_id: item.id, quantity: 1, status: 'consumed' },
    receipt: { order_id: createdOrder.id, status: 'consumed' },
    movements: [
      { type: 'consumption', count: 1, quantity: -1 },
      { type: 'reservation', count: 1, quantity: 1 },
    ],
  });

  const replayed = replayStockConsumption(createdOrder.id, paidSnapshot.payment.id);
  expect(replayed).toBe(false);
  const afterReplay = inspectTestDatabase((db) => ({
    orderCount: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    paymentCount: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
    movementCount: db.prepare("SELECT COUNT(*) AS count FROM stock_movements WHERE order_id=? AND type='consumption'").get(createdOrder.id).count,
    receipt: db.prepare('SELECT order_id,status FROM stock_receipts WHERE order_id=?').get(createdOrder.id),
  }));
  expect(afterReplay).toEqual({
    orderCount: 1,
    paymentCount: 1,
    stock: { quantity: 1, reserved: 0 },
    movementCount: 1,
    receipt: { order_id: createdOrder.id, status: 'consumed' },
  });
});

test('TEST-06 — Refuser un paiement par carte sans créer de commande ni consommer le stock', async ({ appPage: page }) => {
  const itemName = TEST_CATALOG.items.pizza;
  const [itemsResponse, configResponse] = await Promise.all([
    page.request.get('/api/items'), page.request.get('/api/config'),
  ]);
  expect(itemsResponse.status()).toBe(200);
  expect(configResponse.status()).toBe(200);
  const item = (await itemsResponse.json()).find((entry) => entry.name === itemName);
  const config = await configResponse.json();
  const money = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')} ${config.currency}`;
  expect(item).toMatchObject({ available: true, stock_quantity: 2, stock_reserved: 0 });

  const before = inspectTestDatabase((db) => ({
    orderCount: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    paymentCount: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
    reservationCount: db.prepare('SELECT COUNT(*) AS count FROM stock_reservations').get().count,
    movementCount: db.prepare('SELECT COUNT(*) AS count FROM stock_movements').get().count,
  }));
  expect(before).toEqual({
    orderCount: 0, paymentCount: 0, stock: { quantity: 2, reserved: 0 }, reservationCount: 0, movementCount: 0,
  });

  await page.goto('/#/register');
  await page.getByLabel('Nom complet').fill('E2E Paiement Refusé');
  await page.getByLabel('Email').fill('declined-e2e@example.invalid');
  await page.getByLabel('Mot de passe').fill('e2e-declined-password-01');
  await page.locator('form[data-form="register"] button').click();

  const product = page.locator('.dish').filter({ hasText: itemName });
  await expect(product).toBeVisible();
  await expect(product).toContainText(money(item.price));
  await product.locator('button.dish-add-btn').click();
  await expect(page.getByText('Ajouté au panier')).toBeVisible();

  await page.goto('/#/cart');
  const cartLine = page.locator('.cart-line').filter({ hasText: itemName });
  await expect(cartLine).toContainText(money(item.price));
  await expect(page.getByRole('group', { name: `Quantité de ${itemName}` })).toContainText('1');

  await page.goto('/#/checkout');
  await expect(page.locator('#pay-btn')).toBeVisible();
  await page.locator('label:has(input[name="payment_method"][value="card"])').click();
  await page.locator('input[name="phone"]').fill('+216 20 000 003');
  await page.locator('#cnum').fill('4000 0000 0000 0002');
  await page.locator('#cexp').fill('12/39');
  await page.locator('#ccvv').fill('123');

  const paymentAttempt = page.waitForResponse((response) => {
    return new URL(response.url()).pathname === '/api/orders' && response.request().method() === 'POST';
  });
  await page.locator('#pay-btn').click();
  const response = await paymentAttempt;
  expect(response.status()).toBe(402);
  await expect(page.locator('#form-error [role="alert"]')).toContainText('Paiement refusé par la banque');
  await expect(page.locator('#form-error [role="alert"]')).toContainText('Essayez une autre carte');
  await expect(page).toHaveURL(/#\/checkout$/);
  await expect(page.locator('#pay-btn')).toBeEnabled();
  await expect(page.locator('#cnum')).toHaveValue('4000 0000 0000 0002');
  await captureEvidenceScreenshot(page, 'paiement-refuse-reessai');

  const token = await page.evaluate(() => localStorage.getItem('mr_token'));
  expect(typeof token).toBe('string');
  const cartResponse = await page.request.get('/api/cart', { headers: { Authorization: `Bearer ${token}` } });
  expect(cartResponse.status()).toBe(200);
  const cart = await cartResponse.json();
  expect(cart.count).toBe(1);
  expect(cart.lines).toHaveLength(1);
  expect(cart.lines[0]).toMatchObject({ name: itemName, qty: 1, unit_price: item.price, line_total: item.price, available: true });
  expect(cart.stock_sufficient).toBe(true);

  const after = inspectTestDatabase((db) => ({
    orderCount: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    paymentCount: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    stock: db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(item.id),
    reservationCount: db.prepare('SELECT COUNT(*) AS count FROM stock_reservations').get().count,
    movementCount: db.prepare('SELECT COUNT(*) AS count FROM stock_movements').get().count,
    consumptionCount: db.prepare("SELECT COUNT(*) AS count FROM stock_movements WHERE type='consumption'").get().count,
  }));
  expect(after).toEqual({
    orderCount: 0, paymentCount: 0, stock: { quantity: 2, reserved: 0 },
    reservationCount: 0, movementCount: 0, consumptionCount: 0,
  });
});
