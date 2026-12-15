# Novacab Process 0.6.56 — Correction des affectations collaborateurs

## Correction principale
- Les dossiers Novacab utilisent `clients.data.responsable_id`, qui référence `team.id`.
- Le RPC `pilotage_list_portfolio_collaborators_v2()` ne filtre plus les fiches `team` en fonction de `auth_user_id` ni du statut du collaborateur. Il renvoie les identifiants et noms de toutes les fiches du portefeuille courant nécessaires au rapprochement.
- Les collaborateurs sans compte Auth sont identifiés dans les rapports par une clé locale `team:<team_member_id>` ; les collaborateurs ayant un compte conservent leur identifiant Auth pour la compatibilité avec les procédures et leurs responsables.
- Le bridge accepte les clés JSON `responsable_id` et `responsableId` afin de préserver les affectations historiques hétérogènes.
- Les rapports collaborateurs et les rapports programmés s'appuient sur la même clé d'identification.

## Sécurité et périmètre
- La migration modifie uniquement la fonction RPC de lecture utilisée par Novacab Process.
- Aucune écriture, mise à jour ou suppression dans `clients`, `team` ou `portefeuilles`.
- Le RPC reste limité au portefeuille du collaborateur connecté et accessible aux utilisateurs authentifiés.
- Les politiques RLS des tables partagées restent inchangées.

## Déploiement
1. Déployer le ZIP Novacab Process 0.6.56.
2. Exécuter une seule fois `supabase/migrations/20261221_pilotage_report_team_mapping.sql` dans Supabase après vérification de l'historique des migrations.
3. Se reconnecter à Novacab Process, actualiser les données, puis vérifier le rapport cabinet et quelques rapports individuels.

Aucune migration n'a été exécutée par la préparation de cette archive.
