# Novacab Process 0.6.34

## LCB-FT — fiabilisation du suivi des bénéficiaires effectifs

- Contrôle des noms obligatoires, doublons (nature + identité) et pourcentages compris entre 0 et 100 %.
- Lorsqu’un statut PPE est positif, une note d’analyse (fonction, pays, période ou lien) est demandée.
- Comparaison de la liste courante avec le dernier instantané immuable : nouveaux bénéficiaires, retraits et changements de détention, contrôle, résidence, statut PPE, pièce ou source sont signalés.
- Les contrôles bloquants empêchent l’enregistrement et la création d’un instantané tant que les anomalies de saisie ne sont pas corrigées.
- Le total arithmétique des pourcentages est présenté comme indicateur, et non comme test automatique de cohérence : les détentions indirectes, droits de vote et autres moyens de contrôle doivent être analysés séparément.
- Le questionnaire interne standard reste à 14 questions. Aucun parcours client à distance n’est ajouté.

## Vérifications locales

- `npm test` : 144 tests réussis.
- `npm run build` : à vérifier dans un environnement où les dépendances Vite sont installées.
- Les migrations déjà livrées en 0.6.33 restent nécessaires ; aucune nouvelle migration SQL n’est ajoutée dans cette version.
- Les comparaisons s’appuient sur les instantanés déjà enregistrés : créer une nouvelle version figée après validation sur pièces pour établir un nouvel état de référence.

## Limites

La comparaison détecte des différences de saisie entre deux instantanés ; elle ne consulte pas automatiquement le registre national des bénéficiaires effectifs et ne certifie pas l’exactitude des informations. La validation documentaire et l’analyse professionnelle restent indispensables.
