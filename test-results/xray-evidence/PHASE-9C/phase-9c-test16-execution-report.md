# Phase 9C — rapport d’exécution TEST-16

Date : 2026-12-15

## Validations avant exécution

- Le mapping `TEST-16` → `PHASE2C-AC-13.2` et la spec `test/e2e/phase-2c.spec.js` sont configurés dans le runner; il n’accepte qu’un filtre de scénario unique.
- Les assertions Phase 9B relèvent les compteurs `orders` et `payments` avant le POST, puis après la réponse 400; elles exigent zéro au final et l’égalité avant/après.
- Le runner impose une nouvelle DB dans le dossier temporaire propre au run, hors de `data/`, et refuse `data/mon-resto.db` et `data/mon-resto-test.db`. Le serveur enfant écoute sur `127.0.0.1` avec un port dynamique. L’environnement enfant est construit sur liste blanche.
- Le dossier de preuves est propre au scénario, généré avec un nom aléatoire et créé en exclusivité; les fichiers sont écrits sans écrasement.

## Commande exécutée

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-16
```

Playwright : **1 passed (6.2s)**, code de sortie 0. Le seul test exécuté est `PHASE2C-AC-13.2 — soumission checkout avec panier devenu vide`.

## `E2E_SCENARIO_RESULT` complet

```json
{
  "scenario": "TEST-16",
  "status": "PASS",
  "durationMs": 10977,
  "tests": [
    {
      "name": "PHASE2C-AC-13.2 — soumission checkout avec panier devenu vide",
      "status": "PASS",
      "durationMs": 4385,
      "errors": []
    }
  ],
  "assertionsSummary": "Soumission checkout refusée lorsque le panier est devenu vide.",
  "browserDiagnostics": [
    {
      "pageErrors": [],
      "consoleErrors": [
        "Failed to load resource: the server responded with a status of 400 (Bad Request)"
      ],
      "failedRequests": [],
      "serverResponses": []
    }
  ],
  "serverErrors": [],
  "error": null,
  "retainedArtifacts": [],
  "isolationVerified": true,
  "serverStopped": true,
  "serverGracefullyStopped": true,
  "temporaryDirectoryRemoved": true,
  "evidenceArtifacts": [
    "screenshots/xray-screenshot-checkout-panier-vide-message-refus.png",
    "http-responses.json",
    "sqlite-checks.json",
    "browser-diagnostics.json",
    "run.json",
    "evidence.md"
  ]
}
```

`isolationVerified=true`, `serverGracefullyStopped=true` et `temporaryDirectoryRemoved=true`. Le runner a confirmé l’arrêt du serveur et la suppression du répertoire temporaire possédé. Aucune DB protégée n’a été utilisée.

## Preuves persistantes

Dossier exact du run :

`test-results/xray-evidence/TEST-16/ui-20261215T005057742Z-496-6a43e3dc4d90ecd125802ef0e8f22de5/`

Les six fichiers sont présents et lisibles :

1. `screenshots/xray-screenshot-checkout-panier-vide-message-refus.png` — 86970 octets.
2. `http-responses.json` — 9022 octets.
3. `sqlite-checks.json` — 90 octets.
4. `browser-diagnostics.json` — 184 octets.
5. `run.json` — 729 octets.
6. `evidence.md` — 1680 octets.

Les réponses archivées confirment `DELETE /api/cart` HTTP 200 avec `count: 0`, puis `POST /api/orders` HTTP 400 avec `Votre panier est vide`. `sqlite-checks.json` contient les deux snapshots avant/après, chacun avec `orders: 0` et `payments: 0`. `run.json` indique TEST-16/PASS et confirme isolation, arrêt propre et suppression du dossier temporaire.

Les diagnostics ne contiennent aucune erreur de page, requête échouée ou réponse serveur 5xx. Ils contiennent une entrée `consoleErrors` correspondant à la réponse HTTP 400 du refus métier attendu; le test Playwright reste PASS.

## Jira/Xray et modifications

Aucune preuve n’a été téléversée et aucun résultat Jira/Xray n’a été modifié. Aucun code source, ancienne preuve ou dossier de run antérieur n’a été modifié ou supprimé.
