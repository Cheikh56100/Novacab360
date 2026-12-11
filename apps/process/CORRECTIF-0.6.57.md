# Novacab Process 0.6.57 — Affectations réelles et rapports lisibles

## Correction de l'affectation des dossiers

Novacab stocke l'affectation du collaborateur principal dans `clients.data.collaborateur_id` et conserve son libellé dans `clients.data.collab`. La version précédente lisait `responsable_id`, qui ne correspond pas à ce champ métier dans Novacab.

La version 0.6.57 :
- lit `collaborateur_id` et `collab` depuis le JSON `clients.data` ;
- rapproche prioritairement `collaborateur_id` avec `team.id` ;
- utilise le nom `collab` comme secours uniquement lorsqu'il correspond à un seul collaborateur ;
- conserve les anciens champs `responsable_id` comme compatibilité ;
- applique la même résolution aux rapports cabinet, individuels et indicateurs de couverture.

Aucune écriture n'est effectuée dans `clients`, `team` ou les autres tables partagées de Novacab. Aucun changement de migration n'est requis pour ce correctif applicatif. La fonction de lecture du portefeuille ajoutée en 0.6.56 reste requise si elle n'a pas encore été installée.

## Mise en page des rapports

- Remplacement du tableau collaborateur trop large par des fiches individuelles avec ratios par procédure et compteurs d'activité.
- Remplacement du tableau dossier à quinze colonnes par des fiches compactes en deux colonnes.
- SIREN affiché en caractères monospaces et maintenu sur une seule ligne.
- Règles d'impression renforcées pour éviter les coupures de fiches et les tableaux compressés.

## Contrôles

- Tests unitaires et de régression : à exécuter lors de la préparation de l'archive.
- Aucun test connecté à la base Supabase de production.
- Le déploiement doit être suivi d'une nouvelle génération de rapport pour confirmer les volumes réels par collaborateur.
