# Phase 8C — revue statique du périmètre TEST-15

Date : 2026-12-15

## Sources locales consultées

- `test-results/xray-evidence/audit-acceptance-criteria.json` — export local de critères, daté du 2026-12-13.
- `test-results/xray-evidence/PHASE-3E/xray-missing-tests-specifications.md` — spécification locale X3E-04.
- `test/e2e/phase-2c.spec.js` — scénario TEST-15 après Phase 8B.
- `test/api.test.js` — assertions existantes sur les routes admin du stock.
- `server/routes/admin.js` et `server/lib/auth.js` — garde d’accès statique.

Aucun accès Jira/Xray n’a été réalisé. Le texte cité ci-dessous est celui de l’export local, pas une vérification de la définition actuellement publiée dans Jira.

## Description des critères disponible localement

L’export local contient bien les deux champs de description, mais les accents y apparaissent mojibake (`Ã‰tant`, `quantitÃ©s`). Les citations ci-dessous rétablissent uniquement l’encodage des accents; les termes et la ponctuation proviennent des champs locaux :

- **AC-09.1 :** « Étant donné que l’administrateur est connecté, quand il ouvre la page de gestion du stock, alors il consulte les quantités physiques, réservées et disponibles de chaque article. »
- **AC-09.2 :** « Étant donné que l’administrateur est connecté, quand il modifie la quantité physique d’un article avec une valeur valide, alors le système enregistre la nouvelle quantité et actualise le stock disponible. »

Aucun des deux critères ne demande qu’un client ou un utilisateur anonyme tente l’opération, ni ne formule une attente de refus HTTP 403. Les préconditions nomment explicitement une session administrateur.

La spécification locale X3E-04 ajoute comme objectif de test la concordance UI/API et la persistance avec un mouvement. Elle prévoit un compte admin synthétique, un article du seed, la comparaison des valeurs initiales, l’ajustement, puis le contrôle du nouvel état et du mouvement. Elle ne prévoit pas de tentative non-admin.

## Assertions TEST-15 après Phase 8B

Le scénario `PHASE2C-AC-09.1-09.2` :

1. se connecte comme administrateur synthétique et ouvre la page d’inventaire;
2. vérifie les colonnes Physique, Réservé et Disponible;
3. vérifie HTTP 200 pour GET `/api/admin/stock`, trouve `Pizza Soleil E2E` et compare les valeurs initiales de la ligne UI avec la réponse API;
4. diminue de deux unités la quantité physique et vérifie HTTP 200 et le contenu attendu du PATCH;
5. lit en mode lecture seule `stock.quantity` avec l’ID réel de l’article, compare la valeur à `apiAfter.quantity` et à `apiBefore.quantity - 2`, et conserve l’assertion du mouvement `adjustment` de `-2`;
6. vérifie le rafraîchissement UI, les valeurs réservée/disponible et la présence du mouvement dans le tableau.

> Ces assertions correspondent aux deux critères disponibles localement ainsi qu’à l’objectif de couverture additionnel formulé dans X3E-04. Aucune assertion n’a été exécutée pendant cette revue.

## Contrôle non-administrateur : portée et couverture existante

Le refus non-admin est une couverture de sécurité complémentaire, pas une exigence explicite d’AC-09.1 ou AC-09.2. Son absence dans TEST-15 ne bloque donc pas le périmètre fonctionnel obligatoire de ces critères.

Une couverture de sécurité ciblée existe déjà dans `test/api.test.js`, test intitulé `stock : réservation espèces, annulation, consommation carte idempotente et menu atomique` : avec un token client, le test exige HTTP 403 pour GET `/admin/stock` et PATCH `/admin/stock/items/:id`. Le fichier contient aussi des contrôles 403 client pour d’autres routes `/admin`, et `test/stockRisk.test.js` vérifie 401 sans authentification et 403 avec client sur une route admin IA.

Limite restante : l’assertion PATCH 403 de `test/api.test.js` ne compare pas immédiatement la quantité SQLite avant/après cette tentative refusée. La route admin est montée derrière `requireAuth` et `requireAdmin`; ce middleware refuse un rôle autre qu’admin avec HTTP 403. Cette vérification de code et les assertions de test sont constatées statiquement seulement; leur exécution n’est pas établie ici.

## Décision

**READY FOR TEST-15**

Le contrôle non-admin n’est pas exigé par les critères AC-09.1/09.2 disponibles localement. Les assertions fonctionnelles ajoutées en Phase 8B couvrent la consultation, l’affichage cohérent avec l’API, l’ajustement, la persistance, le mouvement et le rafraîchissement UI. La couverture de sécurité HTTP 403 est séparément présente dans le test API existant, avec la limite indiquée ci-dessus.

Cette décision est une revue statique de périmètre; elle ne signifie pas que TEST-15 a été exécuté ou réussi. Aucun fichier source n’a été modifié. Aucun serveur, test, seed, migration ou accès SQLite n’a eu lieu, et aucun résultat Jira/Xray n’a été modifié.
