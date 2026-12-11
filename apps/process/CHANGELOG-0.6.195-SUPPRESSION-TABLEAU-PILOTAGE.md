# Correctif 0.6.195 — Suppression du Tableau de pilotage

- Retrait de l’entrée « Tableau de pilotage » de la navigation principale.
- Retrait du rendu de `PilotageDashboard` et de son import dans `main.jsx`.
- Redirection vers « Vue d'ensemble » si une ancienne navigation tente encore d’ouvrir l’identifiant `pilotage`.
- Aucun indicateur de remplacement ajouté : les indicateurs de procédures (volume, en cours, retards, blocages, terminées et progression) portent sur les mêmes données opérationnelles que le suivi des procédures. Les indicateurs de portefeuille, de budget et de départs/actions restent accessibles dans « Vue d'ensemble », « Budget » et « Pilotage & Performance ».
- Le composant source et les tables de données ne sont pas supprimés physiquement afin de ne pas toucher aux données ni aux migrations ; ils ne sont simplement plus exposés dans l’interface.
