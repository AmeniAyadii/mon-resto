# Actions recommandées — audit en lecture seule

Aucune action Jira/Xray n’a été exécutée.

## Priorité 1 — couverture/traçabilité

1. **A — Lien Story/Test :** revoir TEST-01→SCRUM-9, car TEST-01 exerce le catalogue, non la gestion du stock. Comparer aux Stories catalogue existantes avant décision; ne pas inventer de Story.
2. **B — Critères non testés :** SCRUM-9 AC-9.1/.2; SCRUM-13 AC-13.2; SCRUM-11 AC-11.1/.3; SCRUM-14 AC-14.2..4; SCRUM-17 AC-17.3. Préparer des preuves ciblées, isolées et synthétiques.
3. **C — Preuves partielles :** TEST-02 doit démontrer refus à validation commande/message; TEST-05 le numéro unique; TEST-06 le paiement carte accepté si attendu; TEST-10 AC-21.1 reste PARTIEL tant qu’un vrai LLM n’a pas été vérifié.

## Priorité 2 — documentation et produit

4. Aligner TEST-01..03 sur les fixtures exécutées (Pizza Soleil E2E plutôt que Pizza Margherita si elle n’est pas utilisée).
5. Aligner TEST-05 sur stock initial 2, quantité 1, final 1/réservé 0; qualifier l’idempotence seulement pour stock.consume.
6. Garder la limite TEST-08 sur l’absence de liste de réclamations; toute consultation post-création est une évolution fonctionnelle si elle est exigée.
7. Distinguer backend/API et UI pour TEST-09; ne pas réclamer parcours par ID inexistant.
8. Nommer TEST-10 fournisseur Mock, jamais vrai LLM.

## Priorité 3 — Xray

9. Vérifier si les observations descriptives SCRUM-36/37 sont suffisantes ou si des étapes/résultats de run structurés sont officiellement exigés; le descriptif seul ne les crée pas.
10. Garder PASS existants en l’absence de preuve contraire, conserver les preuves antérieures et n’attacher que les artefacts filtrés.
11. Clarifier si SCRUM-15 AC-15.2 exige chacune des valeurs d’état énumérées; les preuves présentent notamment pending, confirmed, preparing.

| Catégorie | Constat | Action |
|---|---|---|
| A — lien Story/Test | TEST-01 catalogue → SCRUM-9 stock | Revue et décision documentées |
| B — AC non testé | Stock admin/positif/multi-article, panier vide, moyens réception, profil invalide | Scénarios ciblés après accord de périmètre |
| C — preuve insuffisante | Refus commande TEST-02, numéro TEST-05, paiement accepté TEST-06, LLM TEST-10 | Établir l’observable strictement manquant |
| D — documentation | Fixtures, stocks, distinction UI/API | Aligner sur fichiers d’évidence réels |
| E — limite produit | Liste réclamations absente, profil par ID absent, pas de LLM réel | Décision produit distincte si besoin officiel |

Ne pas clôturer la Partie 3 avant couverture des critères et résolution du lien TEST-01. Aucun .env, base réelle ou preuve historique ne doit être touché.
