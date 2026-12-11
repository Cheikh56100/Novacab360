# Évolution 0.6.94 — Inventaire collaborateur

## Objectif
Créer un registre des équipements et autres éléments confiés à un collaborateur, puis contrôler leur restitution à la fin de sa mission.

## Fonctionnalités
- Nouvel espace latéral « Inventaire collaborateur ».
- Création d'une ligne par élément confié, rattachée à un collaborateur actif de l'équipe.
- Catégorie, désignation, numéro de série, quantité, date et état à la remise, observations.
- Contrôle de restitution : à restituer, restitué, à vérifier ou manquant ; date, état au retour et observations.
- Recherche, filtre par statut, indicateurs globaux, modification et suppression.
- Les éléments sont conservés dans le portefeuille même après le départ du collaborateur.

## Sécurité
- Les profils admin, super-admin, expert et directeur de mission peuvent gérer le registre du portefeuille.
- Un collaborateur peut lire uniquement les éléments qui lui sont attribués.
- Les écritures et suppressions sont réservées aux profils habilités, avec politiques RLS.

## Activation
Appliquer dans Supabase SQL Editor : `supabase/migrations/20261118_pilotage_collaborator_inventory.sql`.
Puis déployer la version 0.6.94.
- Journal horodaté des créations et modifications, avec photographie des données au moment de l'événement.
