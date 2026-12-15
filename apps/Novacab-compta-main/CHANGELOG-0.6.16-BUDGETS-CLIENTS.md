# Novacab Compta 0.6.16 — Budgets clients

- Ajout de l’entrée « Budgets clients » dans les passerelles métiers.
- Ajout de la saisie et de la modification d’un budget par client et par exercice.
- Enregistrement dans `process_client_budgets`, la table partagée déjà lue par Novacab Process.
- Calcul automatique des montants mensuels et annuels, HT et TTC (TVA 20 %, comme dans le calcul existant de Process).
- Ajout du téléchargement d’un modèle Excel, de l’import XLSX et de l’export XLSX.
- L’import associe les lignes aux clients du portefeuille par identifiant ou nom, signale les clients non reconnus et ne crée pas de dossier client.
- Les permissions d’écriture suivent les rôles déjà autorisés pour la gestion des budgets dans Novacab Process.
