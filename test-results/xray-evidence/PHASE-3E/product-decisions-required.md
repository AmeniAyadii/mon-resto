# Décisions produit requises — Phase 3E

Ces demandes ne modifient aucune relation Jira ni règle métier. Conserver l'état actuel jusqu'à décision documentée.

## 1. Relation TEST-01 → SCRUM-9

**Constat Jira Phase 3D :** TEST-01 est associé à SCRUM-9, dont le sujet et les critères portent sur la consultation/gestion des quantités de stock. Le contenu visible de TEST-01 porte sur la consultation, recherche et filtrage du catalogue côté client. Cette association paraît incohérente avec la portée observée, mais aucune autre Story cible n'a été confirmée dans cette demande.

**Arbitrage demandé :**

1. TEST-01 doit-il rester associé à SCRUM-9, ou son lien doit-il être déplacé vers une Story existante du catalogue client?
2. Si une autre Story est visée, quelle clé Jira est approuvée et quels critères d'acceptation de cette Story sont démontrés par TEST-01?
3. Confirmez-vous que le cas de gestion du stock de SCRUM-9 nécessite les scénarios administrateur distincts préparés en Phase 3E?

**Effet avant décision :** aucun lien Jira n'est corrigé; le scénario stock admin n'est pas réputé couvert par TEST-01.

## 2. SCRUM-17 AC-17.3 — valeurs de profil invalides

**Constat :** le code/audit local indique un nom obligatoire de 2 à 80 caractères, téléphone optionnel jusqu'à 30 caractères et adresse optionnelle jusqu'à 200 caractères; aucune règle de format métier de téléphone ou d'adresse n'est établie. Ces limites techniques ne définissent pas à elles seules ce que le produit considère « invalide ».

**Arbitrage demandé :**

1. Quelles valeurs sont invalides pour le nom (caractères, espaces, longueur minimale/maximale et traitement des espaces de bord)?
2. Le téléphone est-il libre ou soumis à un format? Si formaté, préciser pays/indicatif, caractères, longueur et exemples valides/invalides.
3. L'adresse peut-elle être absente ou vide? Quelles contraintes métier supplémentaires s'appliquent, le cas échéant?
4. Quels messages et codes d'erreur sont attendus? Une mise à jour invalide doit-elle laisser tous les champs inchangés?

**Effet avant décision :** AC-17.3 demeure PARTIEL; aucun jeu d'entrées négatives Xray ni règle métier n'est inventé.
