# 0.6.145 — Refonte de la présentation Budget et détail des prestations

- Refonte visuelle du tableau de bord Budget : en-tête éditorial, synthèse financière, filtres et tableau de comparaison plus lisible.
- Détail explicite des éléments issus de l’onglet `BUDGET 2026` : facturation, nombre de factures, BOX, nombre de paies, prix unitaire, paie mensuelle HT, comptabilité mensuelle HT, bilan + AG HT annuel et mensuel, totaux mensuels, paie annuelle HT, comptabilité annuelle HT, total annuel HT et TTC.
- Distinction visuelle des dossiers rapprochés et des budgets à renseigner.
- Chargement des champs détaillés depuis la table `process_client_budgets` ; aucune migration supplémentaire requise, les colonnes existaient déjà dans la migration 20270106.
