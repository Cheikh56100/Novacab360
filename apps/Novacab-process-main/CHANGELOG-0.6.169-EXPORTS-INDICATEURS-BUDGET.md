# 0.6.169 — Exports et indicateurs du budget

- Ajout d'un espace « Exports » avec choix du périmètre : ensemble du cabinet ou portefeuille d'un collaborateur.
- Export Excel `.xlsx` avec deux feuilles : détail par dossier et synthèse par collaborateur.
- Rapport imprimable au format PDF via la fonction d'impression du navigateur, avec synthèse, répartition par collaborateur et détail des dossiers.
- Ajout d'un espace « Indicateurs » : budget annuel HT, couverture budgétaire, nombre de dossiers budgétés, budget moyen, budgets à compléter, répartition par collaborateur, alertes de cohérence et équivalents mensuel/trimestriel.
- Les calculs s'appuient sur les clients actifs et les affectations de la fiche Novacab. Les dossiers transférés, archivés et inactifs restent exclus des totaux actifs.
- La saisie, la modification, la création et l'annulation des budgets existantes sont conservées.
- Aucun changement du schéma Supabase ni des données enregistrées.
