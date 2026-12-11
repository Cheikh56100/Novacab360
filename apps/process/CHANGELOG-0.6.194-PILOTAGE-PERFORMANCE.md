# NOVACAB PROCESS 0.6.194 — Pilotage & Performance

- Ajout d'un espace dédié dans la navigation principale du cockpit.
- Première vue d'analyse des départs clients : volumes, motifs documentés, comparaison de période, taux rapporté au portefeuille visible, honoraires annuels disponibles et répartitions par CDM.
- Reprise des sorties historiques depuis le référentiel clients. Les motifs inconnus restent « Motif à renseigner ».
- Lecture des dossiers de fin de mission existants pour enrichir l'historique lorsque le motif est explicite.
- Ajout d'un registre de plans d'action modifiables : priorité, statut, affectation, échéance, client et description.
- Ajout d'un journal append-only des événements d'action et de règles RLS par portefeuille.
- Export CSV compatible Excel des départs filtrés.

## Mise en service

1. Appliquer `supabase/migrations/20261122_pilotage_performance_action_plans.sql` dans Supabase.
2. Déployer la version applicative 0.6.194.
3. Vérifier les accès et la portée des données par profil avant ouverture à tous les utilisateurs.

## Limites connues de cette première livraison

- Le taux de départ utilise le nombre de dossiers actuellement visibles, pas l'effectif historique moyen de la période.
- Les honoraires perdus sont estimés à partir du dernier budget annuel `process_client_budgets.annual_total_ht` disponible à la date de départ ou avant celle-ci. Les dossiers sans budget correspondant sont valorisés à zéro et doivent être contrôlés.
- Les dossiers de fin de mission ne sont comptabilisés que lorsqu'ils disposent d'un `client_id` et d'une date exploitable.
- Les motifs historiques ambigus ne sont pas reclassés automatiquement en insatisfaction.
- La vue par ancienneté et typologie de clients reste à compléter après validation des champs source exacts.
- La génération automatique de plans d'action à partir de seuils KPI et les notifications restent une phase suivante.

## Refonte de l'interface — révision 0.6.194

- Réorganisation en cinq vues : générale, départs clients, analyse CDM, collaborateurs et plans d'action.
- Hiérarchisation visuelle des KPI, filtres de période et points d'attention.
- Ajout de rapports exportables par direction, CDM ou collaborateur.
- Export Excel au format XML Spreadsheet 2003 (`.xls`, ouvrable dans Excel).
- Export PDF via la boîte d'impression du navigateur (choisir « Enregistrer au format PDF »).
- Les exports par collaborateur portent sur les actions affectées ; les exports par CDM portent sur les départs de son périmètre.
