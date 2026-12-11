# Novacab Process 0.6.316 — Tableau de bord des risques clients

## Évolutions
- Ajout d'un onglet « Risques clients » dans Pilotage & Performance.
- Vue portefeuille des dossiers critiques, en vigilance, à surveiller et des évaluations à compléter.
- Détection des facteurs de risque issus des critères renseignés : honoraires, situation financière, retards de transmission, organisation, obligations sociales et fiscales, déclarations.
- Comparaison des deux dernières évaluations historisées afin d'identifier les dégradations (baisse d'au moins 0,50 point), les améliorations et les situations stables.
- Création d'un plan d'action prérempli et rattaché au dossier depuis une alerte.
- Ajout d'une moyenne de fiabilité du portefeuille et du taux de couverture des évaluations.

## Historique et sécurité
- Nouvelle table `pilotage_client_health_history`, alimentée automatiquement par trigger lors de la création ou modification de `relationship.healthProfile`.
- Instantané initial des profils déjà évalués pour constituer le point de départ de l'historique.
- Lecture protégée par RLS selon le portefeuille actif et l'appartenance du client au portefeuille.
- Aucune saisie manuelle de l'historique ; les utilisateurs ne peuvent ni insérer ni modifier directement les instantanés.

## Déploiement
- Appliquer `supabase/migrations/20261201_pilotage_client_health_history.sql` avant d'utiliser la comparaison historique.
- La synthèse courante reste disponible si la migration n'a pas encore été appliquée, mais l'évolution historique sera indisponible.

## Limites fonctionnelles
- Une dégradation n'est signalée qu'à partir de deux évaluations historisées. Le tableau n'invente pas de tendance pour les dossiers qui n'ont pas encore assez d'historique.
- Les alertes reposent sur les informations renseignées par le cabinet et ne constituent pas une preuve de paiement, d'impayé ou de manquement.
