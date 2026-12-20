const { db, tx } = require('./db');
const { hashPassword } = require('./auth');

const DEMO_ITEM_NAMES = [
  'Salade méchouia', "Brik à l'œuf", 'Soupe de légumes', "Couscous à l'agneau",
  'Spaghetti bolognaise', 'Poulet grillé et frites', 'Riz au poulet curry',
  'Margherita', 'Reine', 'Quatre fromages', 'Diavola', 'Classic', 'Cheese Bacon',
  'Veggie', 'Tiramisu', 'Fondant au chocolat', 'Salade de fruits frais',
  'Eau minérale 50 cl', 'Limonade maison', "Jus d'orange pressé", 'Café', 'Thé à la menthe',
];

function ensureDemoStock(itemIds = null) {
  const ids = itemIds || db.prepare(
    `SELECT id FROM items WHERE name IN (${DEMO_ITEM_NAMES.map(() => '?').join(',')})`,
  ).all(...DEMO_ITEM_NAMES).map(({ id }) => id);
  const addStock = db.prepare('INSERT OR IGNORE INTO stock (item_id,quantity,reserved) VALUES (?,0,0)');
  ids.forEach((id) => addStock.run(id));
}

/** Données de démonstration (exécutées uniquement si la base est vide). Prix en centimes. */
function seed() {
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) {
    tx(() => ensureDemoStock());
    return;
  }
  tx(() => {
    const addUser = db.prepare('INSERT INTO users (name,email,password_hash,role,phone,address) VALUES (?,?,?,?,?,?)');
    addUser.run('Administrateur', process.env.ADMIN_EMAIL || 'admin@mon-resto.local',
      hashPassword(process.env.ADMIN_PASSWORD || 'Admin123!'), 'admin', null, null);
    addUser.run('Client Démo', 'client@mon-resto.local', hashPassword('Client123!'), 'customer',
      '+216 20 000 000', '12 rue des Jasmins');

    const cats = [
      ['Entrées', 'Pour commencer', '🥗'], ['Plats', 'Plats du jour et classiques', '🍝'],
      ['Pizzas', 'Cuites au feu de bois', '🍕'], ['Burgers', 'Pain brioché, viande hachée sur place', '🍔'],
      ['Desserts', 'Faits maison', '🍰'], ['Boissons', 'Fraîches ou chaudes', '🥤'],
    ];
    const addCat = db.prepare('INSERT INTO categories (name,description,emoji,position) VALUES (?,?,?,?)');
    const catId = {};
    cats.forEach(([n, d, e], i) => { catId[n] = Number(addCat.run(n, d, e, i).lastInsertRowid); });

    // [catégorie, nom, description, prix, emoji, végétarien, épicé]
    const items = [
      ['Entrées', 'Salade méchouia', 'Poivrons et tomates grillés, thon, œuf', 650, '🥗', 0, 1],
      ['Entrées', 'Brik à l\'œuf', 'Feuille croustillante, thon, câpres, persil', 450, '🥟', 0, 0],
      ['Entrées', 'Soupe de légumes', 'Légumes de saison, filet d\'huile d\'olive', 500, '🍲', 1, 0],
      ['Plats', 'Couscous à l\'agneau', 'Semoule fine, légumes, pois chiches, agneau', 2200, '🍲', 0, 0],
      ['Plats', 'Spaghetti bolognaise', 'Sauce tomate mijotée, bœuf haché, parmesan', 1400, '🍝', 0, 0],
      ['Plats', 'Poulet grillé et frites', 'Cuisse marinée au citron, frites maison', 1600, '🍗', 0, 0],
      ['Plats', 'Riz au poulet curry', 'Poulet tendre, curry doux, riz basmati', 1500, '🍛', 0, 1],
      ['Pizzas', 'Margherita', 'Tomate, mozzarella, basilic', 1100, '🍕', 1, 0],
      ['Pizzas', 'Reine', 'Tomate, mozzarella, jambon de dinde, champignons', 1350, '🍕', 0, 0],
      ['Pizzas', 'Quatre fromages', 'Mozzarella, gorgonzola, chèvre, emmental', 1500, '🧀', 1, 0],
      ['Pizzas', 'Diavola', 'Tomate, mozzarella, merguez, piment', 1400, '🌶️', 0, 1],
      ['Burgers', 'Classic', 'Steak 150 g, salade, tomate, oignon, sauce maison', 1200, '🍔', 0, 0],
      ['Burgers', 'Cheese Bacon', 'Double cheddar, bacon de dinde, sauce barbecue', 1400, '🍔', 0, 0],
      ['Burgers', 'Veggie', 'Galette de légumes et pois chiches, avocat', 1100, '🥬', 1, 0],
      ['Desserts', 'Tiramisu', 'Mascarpone, café, cacao', 700, '🍰', 1, 0],
      ['Desserts', 'Fondant au chocolat', 'Cœur coulant, boule de vanille', 800, '🍫', 1, 0],
      ['Desserts', 'Salade de fruits frais', 'Fruits de saison, menthe', 500, '🍓', 1, 0],
      ['Boissons', 'Eau minérale 50 cl', null, 150, '💧', 1, 0],
      ['Boissons', 'Limonade maison', 'Citron pressé, menthe, sucre de canne', 400, '🍋', 1, 0],
      ['Boissons', 'Jus d\'orange pressé', 'Oranges pressées à la commande', 500, '🍊', 1, 0],
      ['Boissons', 'Café', 'Espresso', 250, '☕', 1, 0],
      ['Boissons', 'Thé à la menthe', 'Avec pignons de pin', 300, '🍵', 1, 0],
    ];
    const addItem = db.prepare(
      'INSERT INTO items (category_id,name,description,price,emoji,vegetarian,spicy) VALUES (?,?,?,?,?,?,?)');
    const itemId = {};
    items.forEach(([c, n, d, p, e, v, s]) => { itemId[n] = Number(addItem.run(catId[c], n, d, p, e, v, s).lastInsertRowid); });
    ensureDemoStock(Object.values(itemId));

    const IMAGES = [
    ['Margherita', 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=70'],
    ['Reine', 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=70'],
    ['Quatre fromages', 'https://images.unsplash.com/photo-1573821663912-569905455b1c?auto=format&fit=crop&w=800&q=70'],
    ['Diavola', 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=800&q=70'],
    ['Classic', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=70'],
    ['Cheese Bacon', 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=800&q=70'],
    ['Veggie', 'https://images.unsplash.com/photo-1520072959219-c595dc870360?auto=format&fit=crop&w=800&q=70'],
    ['Spaghetti bolognaise', 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=70'],
    ['Poulet grillé et frites', 'https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=800&q=70'],
    ['Riz au poulet curry', 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=70'],
    ['Tiramisu', 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=800&q=70'],
    ['Fondant au chocolat', 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=70'],
    ['Salade de fruits frais', 'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=800&q=70'],
    ['Salade méchouia', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=70'],
    ['Limonade maison', 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?auto=format&fit=crop&w=800&q=70'],
    ["Jus d'orange pressé", 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=800&q=70'],
    ['Café', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=70'],
    ['Thé à la menthe', 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=70'],
    //['Brik à l œuf', 'https://www.facebook.com/jow.france/videos/cette-recette-de-brick-%C3%A0-loeuf-est-le-combo-parfait-entre-le-fondant-et-croustil/1918124985742614/'],
    ['Brik à l\'œuf', '/images/brik.jpg'],
    ];
    const setImg = db.prepare('UPDATE items SET image=? WHERE id=?');
    IMAGES.forEach(([n, url]) => itemId[n] && setImg.run(url, itemId[n]));

    const CAT_IMG = { 'Entrées': 'Salade méchouia', 'Plats': 'Spaghetti bolognaise', 'Pizzas': 'Margherita', 'Burgers': 'Classic', 'Desserts': 'Tiramisu', 'Boissons': 'Limonade maison' };
    for (const [c, n] of Object.entries(CAT_IMG)) db.prepare('UPDATE categories SET image=(SELECT image FROM items WHERE id=?) WHERE id=?').run(itemId[n], catId[c]);

    const addMenu = db.prepare('INSERT INTO menus (name,description,price,emoji) VALUES (?,?,?,?)');
    const addMI = db.prepare('INSERT INTO menu_items (menu_id,item_id,qty) VALUES (?,?,1)');
    const menus = [
      ['Menu Midi', 'Brik, spaghetti bolognaise et limonade maison', 1900, '🍽️', ['Brik à l\'œuf', 'Spaghetti bolognaise', 'Limonade maison']],
      ['Menu Pizza', 'Une pizza au choix du chef, un dessert et une boisson', 1700, '🍕', ['Margherita', 'Tiramisu', 'Limonade maison']],
      ['Menu Burger', 'Burger Classic, jus d\'orange et salade de fruits', 1800, '🍔', ['Classic', 'Jus d\'orange pressé', 'Salade de fruits frais']],
    ];
    for (const [n, d, p, e, list] of menus) {
      const id = Number(addMenu.run(n, d, p, e).lastInsertRowid);
      list.forEach((name) => addMI.run(id, itemId[name]));
      db.prepare('UPDATE menus SET image=? WHERE id=?').run(db.prepare('SELECT image FROM items WHERE id=?').get(itemId[list[1]]).image, id);
    }

    const addPromo = db.prepare('INSERT INTO promo_codes (code,type,value,min_order) VALUES (?,?,?,?)');
    addPromo.run('BIENVENUE10', 'percent', 10, 0);
    addPromo.run('MERCI5', 'fixed', 500, 3000);
  });
}

module.exports = { seed };
