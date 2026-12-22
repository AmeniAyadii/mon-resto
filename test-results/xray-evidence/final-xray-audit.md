# Audit final de prÃ©paration Jira / Xray â€” Mon-Resto

Date de lâ€™audit : 13 dÃ©cembre 2026
PÃ©rimÃ¨tre : preuves locales sous `test-results/xray-evidence/`, traÃ§abilitÃ© attendue SCRUM-35/36/37 et prÃ©paration de saisie Xray.

## 1. RÃ©sumÃ© exÃ©cutif

- Les preuves locales montrent des exÃ©cutions Playwright **PASS** pour TEST-01 Ã  TEST-10 (TEST-08 Ã  TEST-10 dans leurs exÃ©cutions UI les plus rÃ©centes). Cela ne signifie pas que les dix cas sont tous couverts intÃ©gralement.
- **TEST-01 Ã  TEST-07 : PASS pour les scÃ©narios automatisÃ©s archivÃ©s.** Les preuves combinent Chromium et, selon le cas, des rÃ©ponses HTTP et des contrÃ´les SQLite filtrÃ©s en lecture seule.
- **TEST-08, TEST-09 et TEST-10 : couverture Xray PARTIAL.** Chaque test a des tests backend PASS et une exÃ©cution UI PASS rÃ©cente, mais des critÃ¨res dÃ©crits restent non couverts par lâ€™interface; TEST-10 utilise un fournisseur Mock et ne valide pas un vrai LLM.
- Les associations actuellement visibles dans Jira nâ€™ont pas pu Ãªtre relues dans cette session : le pont dâ€™accÃ¨s au navigateur/Jira Ã©tait indisponible et aucun connecteur Jira/Xray nâ€™Ã©tait exposÃ©. **Les compositions ci-dessous sont les compositions attendues donnÃ©es pour cet audit, pas une preuve que les liens existent.**
- Ne pas saisir PASS dans Xray pour TEST-08 Ã  TEST-10 sur la seule base des rÃ©sultats automatisÃ©s. Conserver PARTIAL / attendre les preuves complÃ©mentaires selon le processus de lâ€™Ã©quipe.
- Aucun ticket, statut, exÃ©cution, code, base ou configuration nâ€™a Ã©tÃ© modifiÃ©. Aucun test nâ€™a Ã©tÃ© lancÃ© pendant cet audit.

## 2. Sources locales et fraÃ®cheur

Sources examinÃ©es : `README.md`, `coverage-test-01-to-10.md`, `backend-campaign.md`, `backend-campaign.json`, `ui-campaign.md`, `ui-campaign.json`, les fiches `TEST-01.md` Ã  `TEST-10.md`, ainsi que les preuves dÃ©taillÃ©es et `run.json` sous les dossiers TEST-01 Ã  TEST-10.

Les dossiers contiennent pour TEST-01 Ã  TEST-07 des mÃ©tadonnÃ©es dâ€™exÃ©cution individuelles, captures, rÃ©ponses HTTP, diagnostics navigateur, contrÃ´les SQLite filtrÃ©s et fiches. TEST-08 Ã  TEST-10 ont des preuves UI dÃ©taillÃ©es dans les sous-dossiers dâ€™exÃ©cution `ui-*`; certains essais antÃ©rieurs Ã©chouÃ©s sont aussi conservÃ©s.

**FraÃ®cheur Ã  respecter :** les rapports agrÃ©gÃ©s et fiches historiques ne dÃ©crivent pas tous la mÃªme exÃ©cution. Utiliser le `run.json` du dossier dâ€™exÃ©cution individuel retenu comme rÃ©fÃ©rence pour son statut, son identifiant et sa durÃ©e. Lâ€™ancienne campagne globale TEST-01..07 et les rapports backend ciblÃ©s sont des exÃ©cutions distinctes. Ne pas fusionner leurs durÃ©es ou leurs dates en une campagne unique. Pour TEST-08..10, les exÃ©cutions UI PASS les plus rÃ©centes listÃ©es dans `ui-campaign.md` sont celles dÃ©crites ci-dessous.

## 3. Matrice des dix cas et preuves

| Test / cas Xray | User Story | RÃ©sultat local et fonctionnalitÃ© | Preuves locales observÃ©es | Couverture et limites |
|---|---|---|---|---|
| TEST-01 / SCRUM-25 | Ã€ confirmer dans Jira | **PASS** â€” consulter le catalogue, catÃ©gories, noms/prix, images/fallback, recherche, filtre catÃ©gorie/vÃ©gÃ©tarien, menus | Chromium; capture `TEST-01/screenshots/xray-screenshot-catalogue-filtres-menu.png`; API catalogue; assertions UI et contrÃ´les SQLite de fixture | Ã‰cart Ã  signaler : la fiche Xray nomme Â« Pizza Margherita Â», la fixture dÃ©terministe utilise Â« Pizza Soleil E2E Â». Les assertions prouvent le comportement du catalogue, pas lâ€™identitÃ© exacte du produit Xray. |
| TEST-02 / SCRUM-26 | Ã€ confirmer dans Jira | **PASS** â€” produit de stock nul visible et non achetable | Chromium; badge/Ã©tat indisponible; bouton dÃ©sactivÃ©; tentative API dâ€™ajout refusÃ©e HTTP 409; panier et stock inchangÃ©s | Comportement UI et refus API couvert dans la fixture isolÃ©e. Revoir les libellÃ©s exacts attendus de la fiche Xray dans Jira. |
| TEST-03 / SCRUM-27 | Ã€ confirmer dans Jira | **PASS** â€” ajout, ajustement quantitÃ©, calcul panier, suppression | Capture panier; assertions de quantitÃ©, prix, sous-total, livraison, total et disparition; contrÃ´les dâ€™Ã©tat | Valide les interactions testÃ©es dans lâ€™interface et les rÃ¨gles tarifaires de lâ€™application. Aucun contrÃ´le de commande payÃ©e nâ€™appartient Ã  ce test. |
| TEST-04 / SCRUM-28 | Ã€ confirmer dans Jira | **PASS** â€” quantitÃ© supÃ©rieure au stock bloquÃ©e | Chromium; erreur HTTP 409; instantanÃ©s SQLite : aucune commande/paiement crÃ©Ã©, stock inchangÃ©; panier conservÃ© avec la quantitÃ© demandÃ©e | Le rÃ©sultat observÃ© est cohÃ©rent avec le refus de commande; comparer le texte exact de lâ€™erreur avec lâ€™attendu de la fiche Jira. |
| TEST-05 / SCRUM-29 | Ã€ confirmer dans Jira | **PASS** â€” paiement acceptÃ© et dÃ©crÃ©ment du stock | Chromium; paiement acceptÃ©; une commande et un paiement; stock dÃ©crÃ©mentÃ© de la quantitÃ© commandÃ©e; rÃ©servation/mouvement cohÃ©rents; contrÃ´les SQLite | Lâ€™idempotence dÃ©montrÃ©e est celle de `stock.consume`. Aucun rejeu complet de lâ€™API de paiement nâ€™est prouvÃ© : ne pas prÃ©senter cette preuve comme une protection de bout en bout contre le rejeu du paiement. |
| TEST-06 / SCRUM-30 | Ã€ confirmer dans Jira | **PASS** â€” paiement refusÃ© | Chromium; refus observÃ© HTTP 402; message et possibilitÃ© de comprendre/rÃ©essayer; Ã©tat SQLite du paiement, stock, rÃ©servations, mouvements, commande et panier | La preuve distingue correctement la commande non payÃ©e du paiement acceptÃ© absent. VÃ©rifier dans Jira les attentes exactes sur lâ€™existence/statut dâ€™une commande non payÃ©e. |
| TEST-07 / SCRUM-31 | Ã€ confirmer dans Jira | **PASS** â€” historique de commande et isolation entre clients | Chromium; statuts/dates/acteurs et Ã©tat vide; accÃ¨s inter-client refusÃ© HTTP 404; contrÃ´les SQLite avant/aprÃ¨s | Parcours historique et refus dâ€™accÃ¨s couvert selon les assertions archivÃ©es. Aucun test manuel sÃ©parÃ© nâ€™est archivÃ©. |
| TEST-08 / SCRUM-32 | SCRUM-18 (association vue dans une inspection antÃ©rieure, non revalidÃ©e) | **PARTIAL** â€” rÃ©clamation sur commande livrÃ©e. Backend 6/6; UI Playwright PASS | UI ID `ui-20261213T150737710Z-15312`, total 11 858 ms, Playwright 5 118 ms; capture de confirmation; POST crÃ©ation 201 puis doublon 409; SQLite temporaire 0â†’1 puis reste 1; formulaire vide non envoyÃ© | Le navigateur prouve la crÃ©ation et le refus du doublon. Pas dâ€™Ã©cran client pour relire/lister une rÃ©clamation aprÃ¨s crÃ©ation. RÃ©sultat Xray global PARTIAL. |
| TEST-09 / SCRUM-33 | SCRUM-17 (association vue dans une inspection antÃ©rieure, non revalidÃ©e) | **PARTIAL** â€” confidentialitÃ©/isolation de profils. Backend 5/5; UI Playwright PASS | UI ID `ui-20261213T150904486Z-16688`, total 10 192 ms, Playwright 2 757 ms; deux sessions synthÃ©tiques; capture profil masquÃ©e; rÃ©ponses profil/auth observÃ©es; SQLite confirme deux fixtures | Lâ€™UI confirme lâ€™affichage sÃ©parÃ© et la redirection anonyme. Aucun Ã©cran/route UI de profil par identifiant Ã  attaquer; modifications et mot de passe sont testÃ©s backend seulement. Dans lâ€™inspection Jira antÃ©rieure, Â« Result obtained Â» Ã©tait vide : vÃ©rifier si ce champ est encore requis. |
| TEST-10 / SCRUM-34 | SCRUM-21 (association vue dans une inspection antÃ©rieure, non revalidÃ©e) | **PARTIAL** â€” interface Text-to-SQL et garde-fous. Backend 4/4; UI Playwright PASS **avec Mock** | UI ID `ui-20261213T150756332Z-8700`, total 10 326 ms, Playwright 3 256 ms; capture UI; requÃªte Mock HTTP 200; validation de longueur; SQL/rÃ©sultat affichÃ©; compteurs SQLite inchangÃ©s | Le fournisseur est Mock : cela ne valide pas le comportement, la qualitÃ© ou la sÃ©curitÃ© dâ€™un vÃ©ritable LLM. Les attaques de politique SQL et les contrÃ´les read-only sont couverts backend, pas par un LLM rÃ©el/UI. Couverture Xray PARTIAL. |

### DÃ©tail de lâ€™audit des fiches Xray

Les fichiers locaux dÃ©crivent le comportement observÃ©, mais ne sont pas des copies complÃ¨tes des descriptions Jira. Sans accÃ¨s live aux tickets, les champs suivants ne peuvent pas Ãªtre contrÃ´lÃ©s de faÃ§on fiable pour **TEST-01 Ã  TEST-10** : User Story associÃ©e, objectif exact rÃ©digÃ©, prÃ©conditions, jeu de donnÃ©es indiquÃ©, sÃ©quence numÃ©rotÃ©e et rÃ©sultat attendu de chaque Ã©tape, champs Â« Result obtained Â», labels/prioritÃ© et piÃ¨ces jointes Jira. Il serait trompeur de dÃ©clarer ces champs conformes Ã  partir des seuls rapports dâ€™exÃ©cution.

Points dÃ©jÃ  identifiÃ©s dans les preuves et inspections historiques, Ã  revalider sur les tickets :

- **TEST-01 :** nom de produit diffÃ©rent entre fiche Xray et fixture.
- **TEST-05 :** niveau dâ€™idempotence plus Ã©troit que le rejeu du paiement entier.
- **TEST-08 :** le scÃ©nario local couvre crÃ©ation/doublon et commande livrÃ©e, mais pas la relecture ultÃ©rieure dans une liste client. DonnÃ©es de test du backend et UI sont synthÃ©tiques; aligner les prÃ©conditions Jira sur ce fait.
- **TEST-09 :** isolement UI de deux comptes synthÃ©tiques, mais les essais de modification et de changement de mot de passe restent cÃ´tÃ© backend. La fiche qui demande une tentative UI via identifiant doit Ãªtre comparÃ©e Ã  lâ€™application rÃ©ellement prÃ©sente; ne pas inventer une route UI.
- **TEST-10 :** le succÃ¨s UI est spÃ©cifiquement Mock. Toute formulation Jira qui indique une gÃ©nÃ©ration par un LLM rÃ©el doit Ãªtre corrigÃ©e ou la preuve rÃ©elle fournie avant de dÃ©clarer le critÃ¨re satisfait.
- **TEST-02 Ã  TEST-07 :** les rapports contiennent des assertions prÃ©cises, mais lâ€™attendu exact par Ã©tape et les prÃ©conditions ne sont pas disponibles dans les artefacts locaux examinÃ©s; comparer ces champs Ã  Jira avant la saisie.

## 4. User Stories TEST-08 Ã  TEST-10

| User Story | Tests locaux | Statut de couverture conseillÃ© | Ã‰tat des preuves |
|---|---|---|---|
| SCRUM-18 â€” rÃ©clamations | TEST-08 / SCRUM-32 | **PARTIAL** | API 6/6 + UI PASS, mais absence de consultation client ultÃ©rieure de la rÃ©clamation. Lâ€™association story-ticket provient dâ€™une inspection antÃ©rieure et doit Ãªtre relue. |
| SCRUM-17 â€” confidentialitÃ© profils | TEST-09 / SCRUM-33 | **PARTIAL** | API 5/5 + UI PASS de deux profils isolÃ©s; mutation/identifiant cÃ´tÃ© UI non vÃ©rifiÃ©s. Revoir le champ de rÃ©sultat Xray vide signalÃ© dans lâ€™inspection historique. |
| SCRUM-21 â€” Text-to-SQL | TEST-10 / SCRUM-34 | **PARTIAL** | API 4/4 + UI PASS avec Mock; aucune validation dâ€™un vÃ©ritable LLM. Conserver cette distinction dans le dossier dâ€™Ã©valuation. |

Les associations ci-dessus ne sont pas revalidÃ©es dans Jira au cours de cet audit. Confirmer les liens Story/Test en ouvrant les tickets.

## 5. TraÃ§abilitÃ© attendue et associations Jira

La composition demandÃ©e est :

- **SCRUM-35 (Test Plan)** : TEST-01 Ã  TEST-10.
- **SCRUM-36 (Test Execution 1)** : TEST-01 Ã  TEST-07.
- **SCRUM-37 (Test Execution 2)** : TEST-08 Ã  TEST-10.

Cette composition est une **cible de prÃ©paration**. Lâ€™audit courant ne peut pas confirmer quâ€™un seul de ces liens existe effectivement. Lâ€™ancien rapport local `coverage-test-01-to-10.md` consigne une inspection passÃ©e oÃ¹ les dix tests apparaissaient dans le plan et oÃ¹ les panneaux Tests des exÃ©cutions nâ€™exposaient pas de lignes associÃ©es; cette observation est historique et nâ€™est pas une vÃ©rification live de lâ€™Ã©tat actuel.

| User Story | Test Xray | Test Plan attendu | Test Execution attendue | Ã‰tat association vÃ©rifiÃ© aujourdâ€™hui |
|---|---|---|---|---|
| Ã€ vÃ©rifier | SCRUM-25 / TEST-01 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| Ã€ vÃ©rifier | SCRUM-26 / TEST-02 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| Ã€ vÃ©rifier | SCRUM-27 / TEST-03 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| Ã€ vÃ©rifier | SCRUM-28 / TEST-04 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| Ã€ vÃ©rifier | SCRUM-29 / TEST-05 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| Ã€ vÃ©rifier | SCRUM-30 / TEST-06 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| Ã€ vÃ©rifier | SCRUM-31 / TEST-07 | SCRUM-35 | SCRUM-36 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| SCRUM-18 (historique) | SCRUM-32 / TEST-08 | SCRUM-35 | SCRUM-37 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| SCRUM-17 (historique) | SCRUM-33 / TEST-09 | SCRUM-35 | SCRUM-37 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |
| SCRUM-21 (historique) | SCRUM-34 / TEST-10 | SCRUM-35 | SCRUM-37 | Non vÃ©rifiable â€” accÃ¨s Jira indisponible |

## 6. Informations et preuves manquantes

1. VÃ©rification live des associations Test Plan â†” Tests, Test Execution â†” Tests et Test â†” User Story.
2. Relecture des prÃ©conditions, donnÃ©es, Ã©tapes numÃ©rotÃ©es et rÃ©sultats attendus directement sur les dix fiches; les preuves locales seules ne permettent pas de valider la qualitÃ© rÃ©dactionnelle de ces champs.
3. Confirmer si les champs de rÃ©sultat Jira sont renseignÃ©s, notamment le champ signalÃ© vide pour TEST-09 dans lâ€™inspection passÃ©e.
4. Pour TEST-01, dÃ©cider si lâ€™Ã©cart de fixture (Pizza Soleil E2E / Pizza Margherita) est acceptable comme Ã©quivalence de comportement ou si la fixture doit Ãªtre alignÃ©e avant lâ€™Ã©valuation.
5. Pour TEST-05, preuve dâ€™un Ã©ventuel rejeu complet de paiement, uniquement si le critÃ¨re Xray exige cette garantie.
6. Pour TEST-08, critÃ¨re de consultation/relecture aprÃ¨s crÃ©ation, si prÃ©sent dans Xray.
7. Pour TEST-09, dÃ©finir une preuve dÃ©fendable du refus dâ€™accÃ¨s aux donnÃ©es dâ€™un tiers au niveau UI ou confirmer que le critÃ¨re est backend/API.
8. Pour TEST-10, preuve avec fournisseur rÃ©el dans un environnement autorisÃ© et contrÃ´lÃ© si lâ€™Ã©valuation exige un vÃ©ritable LLM. Le rapport actuel ne lâ€™apporte pas.
9. DÃ©cider quelles captures, rÃ©sumÃ©s HTTP et contrÃ´les SQLite filtrÃ©s joindre dans Xray. Les bases SQLite elles-mÃªmes ne doivent pas Ãªtre jointes.

## 7. Actions manuelles Xray

AprÃ¨s rÃ©tablissement de lâ€™accÃ¨s, en lecture seule dâ€™abord :

1. Ouvrir SCRUM-35 et vÃ©rifier que son tableau contient prÃ©cisÃ©ment TEST-01 Ã  TEST-10.
2. Ouvrir SCRUM-36 et vÃ©rifier que la liste contient uniquement TEST-01 Ã  TEST-07; ouvrir SCRUM-37 et vÃ©rifier quâ€™elle contient uniquement TEST-08 Ã  TEST-10. Une phrase en description ne prouve pas le lien.
3. Si les liens manquent, prÃ©parer leur ajout sans crÃ©er une deuxiÃ¨me exÃ©cution; Ã©viter que le mÃªme test soit en double dans une exÃ©cution.
4. Ouvrir les dix fiches, confirmer les User Stories et comparer les prÃ©conditions/Ã©tapes/attendus Ã  la matrice ci-dessus et aux preuves.
5. Joindre les artefacts filtrÃ©s pertinents ou rÃ©fÃ©rencer les chemins/identifiants des rapports; joindre les captures de lâ€™interface pour les assertions UI. Ne joindre ni base temporaire ni secrets.
6. Saisir les rÃ©sultats dans les exÃ©cutions appropriÃ©es seulement aprÃ¨s rÃ©solution des Ã©carts et conformÃ©ment Ã  lâ€™Ã©chelle PASS/FAIL/PARTIAL/BLOCKED de lâ€™Ã©quipe. Garder TEST-08..10 PARTIAL si leurs critÃ¨res restants ne sont pas couverts; ne pas convertir automatiquement.
7. Pour TEST-10, nommer explicitement le fournisseur Mock et noter quâ€™aucune conclusion sur un LLM rÃ©el nâ€™est permise.
8. VÃ©rifier une derniÃ¨re fois lâ€™absence de doublons et que le plan rÃ©fÃ©rence les dix cas sans importer les exÃ©cutions comme nouveaux tests.

## 8. Recommandations pour la prÃ©sentation de lâ€™Ã©valuation

- PrÃ©senter la matrice localement comme preuve dâ€™exÃ©cution automatisÃ©e, en sÃ©parant clairement rÃ©sultats navigateur, rÃ©sultats API/backend et vÃ©rifications SQLite.
- PrÃ©senter TEST-01 Ã  TEST-07 comme PASS de leurs scÃ©narios E2E archivÃ©s, avec les limitations TEST-01 et TEST-05 explicitÃ©es.
- PrÃ©senter TEST-08 Ã  TEST-10 comme couverture PARTIAL malgrÃ© leurs exÃ©cutions backend/UI PASS.
- Montrer que les fixtures et DB sont isolÃ©es; ne jamais prÃ©senter la base rÃ©elle comme donnÃ©e de test.
- DÃ©crire TEST-10 comme test de lâ€™interface en mode Mock et des garde-fous backend automatisÃ©s, sans prÃ©tendre quâ€™un modÃ¨le rÃ©el a Ã©tÃ© interrogÃ©.
- Ne pas prÃ©senter une association ou un statut Jira comme Ã©tabli avant vÃ©rification de la page actuelle.
- Mentionner les exÃ©cutions antÃ©rieures Ã©chouÃ©es de TEST-09/TEST-10 comme historique corrigÃ©, et retenir les derniers runs PASS comme preuve actuelle; conserver les deux informations pour la traÃ§abilitÃ©.

## 9. Conclusion

Les preuves locales sont suffisantes pour prÃ©parer la saisie des rÃ©sultats et dÃ©montrer une campagne automatisÃ©e, mais **la campagne nâ€™est pas prÃªte Ã  Ãªtre dÃ©clarÃ©e intÃ©gralement PASS dans Xray** : les trois derniers scÃ©narios restent PARTIAL selon leurs limites documentÃ©es et lâ€™appartenance actuelle aux exÃ©cutions nâ€™a pas Ã©tÃ© vÃ©rifiÃ©e. Les associations Jira et les descriptions des dix fiches doivent Ãªtre relues en live avant validation finale.

Ce fichier est un rapport dâ€™audit prÃ©paratoire, pas une mise Ã  jour Jira/Xray et pas une preuve que les associations attendues existent.
# Addendum de vérification Jira — 13 décembre 2026

Cet addendum actualise les constats Jira précédents, sans supprimer leur historique. Le navigateur Jira authentifié a permis de consulter les objets live.

## Composition observée

- SCRUM-35 Test Plan : SCRUM-25 à SCRUM-34, soit TEST-01 à TEST-10; compteur de plan TO DO 10/10.
- SCRUM-36 : SCRUM-25 à SCRUM-31, soit TEST-01 à TEST-07; chaque ligne PASSED, total 7/7.
- SCRUM-37 : SCRUM-32 à SCRUM-34, soit TEST-08 à TEST-10; chaque ligne PASSED, total 3/3.
- Le run TEST-10 lié à SCRUM-37 reste PASSED. Sa page montre zéro étape structurée et aucune constatation de run. Son statut n'a pas été modifié.

## Modifications documentaires effectuées dans Jira

TEST-01 à TEST-06, TEST-08, TEST-09 et TEST-10 ont reçu une description corrigée/fondée sur les preuves locales. Les contenus comprennent les préconditions/données/étapes et résultats attendus/obtenus pertinents. TEST-07 n'a pas été modifié. Aucun statut de run, lien de couverture ou résultat n'a été modifié. Aucun test ou campagne n'a été relancé.

Points principaux : fixture Pizza Soleil E2E/Plat Rupture E2E remplace Pizza Margherita dans les descriptions concernées; les données de stock de TEST-05 correspondent au scénario; TEST-06 explicite le code 402 et l'absence de consommation; TEST-08 décrit la création sans revendiquer une liste inexistante; TEST-09 décrit l'isolation liée à la session sans parcours UI par ID; TEST-10 nomme explicitement le fournisseur Mock et l'absence de validation du LLM réel.

## Liens de couverture observés et limites

Liens Story relevés dans Jira/contexte des tickets : TEST-01 → SCRUM-9 (à confirmer, possible écart fonctionnel); TEST-03 → SCRUM-13; TEST-05 → SCRUM-13; TEST-07 → SCRUM-15 (à revalider); TEST-08 → SCRUM-18; TEST-09 → SCRUM-17; TEST-10 → SCRUM-21. Les liens de TEST-02, TEST-04 et TEST-06 n'ont pas été établis ici. Ne pas confondre l'absence de vérification dans ce rapport avec une absence de lien Jira.

Les critères d'acceptation officiels et la chaîne Epic → Story → AC → Test → Execution → résultat n'ont pas été vérifiés intégralement. Les étapes Xray consultées sont textuelles dans Description; elles ne sont pas des étapes structurées. La matrice `coverage-test-01-to-10.md` consigne les liens connus et inconnus sans inventer de relation ni de pourcentage.

## Analyse des résultats

- Jira/Xray : PASS 10 (7 dans SCRUM-36, 3 dans SCRUM-37); FAIL 0 observé; TO DO 0 dans les deux exécutions. Le plan reste affiché TO DO 10/10, champ agrégé distinct.
- Local : TEST-01..07 E2E PASS; TEST-08 backend 6/6 et UI PASS; TEST-09 backend 5/5 et UI PASS; TEST-10 backend 4/4 et UI PASS sous Mock. La campagne backend globale archivée indique 45/45.
- La couverture Xray globale des trois derniers cas demeure PARTIAL au regard des parcours et intégrations absents/non testés. Les résultats PASS Jira préexistants ne démontrent pas le LLM réel, une liste de réclamations, ni une route UI profil par ID.

Conclusion : les compositions et états Jira demandés sont vérifiés, mais la partie 3 n'est pas déclarée terminée, faute de vérification complète des exigences officielles de priorité et traçabilité Epic/Story/AC.

## Addendum — traçabilité Stories et documentation des runs (13 décembre 2026)

Vérification complémentaire des liens Jira :

| Tests | User Story (priorité) | Epic parent |
|---|---|---|
| TEST-01, TEST-02 | SCRUM-9 (High) | SCRUM-5 — Gestion du catalogue et des stocks |
| TEST-03, TEST-05 | SCRUM-13 (High) | SCRUM-6 — Gestion des commandes et suivi |
| TEST-04 | SCRUM-11 (High) | SCRUM-5 — Gestion du catalogue et des stocks |
| TEST-06 | SCRUM-14 (High) | SCRUM-6 — Gestion des commandes et suivi |
| TEST-07 | SCRUM-15 (High) | SCRUM-6 — Gestion des commandes et suivi |
| TEST-08, TEST-09 | SCRUM-18, SCRUM-17 (High) | SCRUM-7 — Gestion des clients et des réclamations |
| TEST-10 | SCRUM-21 (High) | SCRUM-8 — Analyse intelligente des données avec l'IA |

Les Stories ont des critères d'acceptation renseignés. Le lien test→Story et le parent Epic sont établis. Il ne suffit pas à démontrer la couverture complète de chaque AC : TEST-01 (catalogue) est lié à SCRUM-9 (consultation/gestion du stock), ce qui révèle un écart de périmètre à résoudre ou à justifier. La table d'AC détaillée n'a pas pu être comparée intégralement aux étapes des dix tests.

### Observations à enregistrer dans Jira après réouverture d'une session authentifiée

Les tentatives de modification du résumé/description des exécutions n'ont pas été enregistrées. Une nouvelle fenêtre Jira demande une connexion; ne pas utiliser de données d'authentification dans cette reprise. Aucun commentaire n'a été sauvegardé.

Texte proposé pour le commentaire SCRUM-36 (références internes aux preuves existantes) :

> Observations issues des preuves automatisées archivées (aucune campagne relancée pendant cette reprise). TEST-01 catalogue/recherche, TEST-02 produit indisponible, TEST-03 quantités et totaux du panier, TEST-04 stock insuffisant (409), TEST-05 paiement accepté et consommation du stock, TEST-06 paiement refusé (402, panier conservé, aucune consommation), TEST-07 historique et isolation entre clients : résultats locaux PASS documentés individuellement dans `test-results/xray-evidence/TEST-01/` à `TEST-07/`. Specs principales : `test/e2e/catalog-cart.spec.js` et `test/e2e/orders.spec.js`. Limite TEST-05 : preuve d'idempotence de `stock.consume` seulement, pas du rejeu HTTP complet du paiement. Résultats Jira existants PASSED conservés.

Texte proposé pour le commentaire SCRUM-37 :

> Observations issues des preuves existantes, sans relance de campagne. TEST-08 : backend 6/6 et UI PASS pour formulaire, création HTTP 201, confirmation, refus du doublon HTTP 409 et compte temporaire 0→1→1; aucune liste client de réclamations n'est disponible. TEST-09 : backend 5/5 et UI PASS pour redirection anonyme et isolation des profils liée à la session; pas de route UI par ID, contrôle de mot de passe backend seulement. TEST-10 : backend 4/4 et UI PASS avec le fournisseur Mock; garde-fous SQL et exécution de SELECT autorisé testés contre base temporaire, mais aucun vrai LLM n'a été appelé. Ne pas interpréter Mock comme une intégration LLM. Références : `test-results/xray-evidence/TEST-08/`, `TEST-09/`, `TEST-10/`, `backend-campaign.md`, `ui-campaign.md`. Les trois résultats Xray PASSED existants sont conservés; la couverture de TEST-08/09/10 demeure PARTIAL.

Ces commentaires doivent être enregistrés puis relus dans SCRUM-36 et SCRUM-37. L'accès à Jira devra être restauré par l'utilisateur. La partie 3 reste incomplète jusqu'à cette vérification et à la résolution/documentation de la couverture des AC prioritaires.

## Addendum de clôture de cette reprise — 13 décembre 2026

Les descriptions de SCRUM-36 et SCRUM-37 ont été effectivement sauvegardées et relues après navigation/rechargement. Elles contiennent des observations par test, preuves locales référencées et limites. Les runs Xray restent PASSED 7/7 et 3/3; aucun résultat n'a été modifié. Il ne s'agit pas de champs de résultats d'étapes structurées : le Run TEST-10 conserve zéro étape structurée. L'audit détaillé des AC prouve seulement une couverture partielle de la plupart des Stories, selon la matrice à jour. La partie 3 n'est pas considérée terminée.
