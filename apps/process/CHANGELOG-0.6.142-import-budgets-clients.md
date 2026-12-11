# Novacab Process 0.6.142 — Import des budgets clients

- Ajout d'un import Excel dédié à l'onglet `BUDGET 2026` (en-têtes ligne 4, données à partir de la ligne 5).
- Prévisualisation des dossiers, des montants et du rapprochement avec les clients Novacab avant validation.
- Import isolé dans `process_client_budgets` : aucune modification des fiches clients, des factures ou des données de comptabilité.
- Réimport d'un même client et d'un même exercice mis à jour, sans créer de doublon.
- Lignes sans correspondance conservées avec leur nom source et signalées pour rapprochement ultérieur.
- Ajout de la migration Supabase `20270106_process_client_budgets.sql`.
