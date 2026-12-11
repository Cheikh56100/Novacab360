# Novacab Process 0.6.333 — Synchronisation Registre client / Suivi bilans

## Diagnostic
Le Suivi bilans ne listait que les dossiers déjà présents dans `pilotage_depots_bilans`. La migration précédente faisait un rattachement initial, mais aucun mécanisme permanent ne créait les lignes pour les nouveaux dossiers ni ne réparait les dossiers manquants.

## Correction
- Ajout d'une RPC sécurisée qui complète les rattachements manquants du portefeuille de l'utilisateur connecté.
- Appel de cette synchronisation avant le chargement du Suivi bilans.
- Trigger SQL pour rattacher automatiquement les dossiers à leur création ou à la mise à jour de la fiche client.
- `ON CONFLICT DO NOTHING` : les fiches de suivi existantes et leurs données métier ne sont pas écrasées.
- Contrôle serveur du membre actif et de son portefeuille.

## Installation
La migration `20261203_process_sync_clients_suivi_bilans.sql` doit être examinée puis appliquée sur Supabase avant de déployer l'application. À la première ouverture du Suivi bilans après migration, les dossiers Novacab manquants du portefeuille seront rattachés automatiquement.
