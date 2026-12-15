# Novacab Process 0.6.247 — Rentabilité par portefeuille

## Évolution
Ajout d'une quatrième analyse dans « Rentabilité du cabinet & des équipes » : la rentabilité par portefeuille de chef de mission.

## Contenu
- Regroupement des dossiers actifs par chef de mission.
- Consolidation du budget annuel HT des dossiers du portefeuille.
- Prise en compte du coût salarial du chef de mission, des collaborateurs principaux et des collaborateurs assistants intervenant sur les dossiers.
- Affichage des salaires bruts et des coûts employeur annuels ventilés, des ratios de rentabilité, de l'écart à l'objectif et du taux de couverture des coûts renseignés.
- Les collaborateurs intervenant dans plusieurs portefeuilles voient leur coût réparti au prorata du nombre de dossiers suivis dans chacun de ces portefeuilles. Cette règle évite de compter deux fois leur salaire dans la consolidation des portefeuilles.
- Les paramètres de salaire et les objectifs individuels continuent d'être saisis dans les lignes de rentabilité par collaborateur / chef de mission et restent stockés dans `process_collaborator_costs`.

## Fichiers
- `src/strategic/CollaboratorProfitabilityPanel.jsx` : ajout de la quatrième section.
- `src/strategic/portfolioProfitability.js` : calcul pur de la ventilation par portefeuille.
- `tests/portfolio-profitability.test.js` : tests de regroupement, ventilation et exclusion des dossiers archivés.

## Données et déploiement
- Aucune nouvelle table ni migration Supabase.
- Réutilisation de `process_collaborator_costs` et des affectations client déjà synchronisées depuis Novacab.
- Déployer le front Novacab Process 0.6.247 après vérification du build dans l'environnement de déploiement.

## Hypothèses
- Un « portefeuille » désigne ici l'ensemble des dossiers actifs rattachés à un chef de mission.
- Les collaborateurs pris en compte sont le collaborateur principal (`responsableId`) et le collaborateur assistant (`collaborateurAssistantId`).
- La ventilation des salaires des membres partagés est proportionnelle au nombre de dossiers distincts sur lesquels ils interviennent dans chaque portefeuille.
- Les coûts non renseignés ne sont pas estimés automatiquement : ils sont exclus des ratios et visibles dans la couverture des coûts.
