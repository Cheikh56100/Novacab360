# Novacab Process 0.6.69 — Correctifs de fiabilisation

## Modifications

- Ajout d'une migration corrective qui autorise explicitement le statut `deleted` dans `ldm_prospects.opening_status`, utilisé par la suppression définitive contrôlée.
- La migration recrée la contrainte avec les quatre statuts existants (`not_requested`, `pending`, `rejected`, `created`) et le statut `deleted`. Elle peut être appliquée même si la contrainte a déjà été corrigée manuellement.
- Ajout du fichier `.env.example` avec les deux variables Supabase nécessaires. Seule la clé publique `anon` doit être utilisée dans le navigateur ; jamais `service_role`.
- Correction de l'indicateur obsolète « Passerelles métiers 0 / 5 » sur le tableau de bord.
- Harmonisation de la version affichée, du `package.json` et du `package-lock.json` en `0.6.69`.

## Installation

1. Décompresser l'archive et conserver le dossier `Novacab-Process-0.6.69`.
2. Copier `.env.example` vers `.env`, puis renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
3. Installer les dépendances avec `npm ci`.
4. Exécuter `npm test`, puis `npm run build`.
5. Dans Supabase, vérifier la migration dans `supabase/migrations/20261113_pilotage_client_deletion_status_fix.sql` et l'appliquer une seule fois via l'éditeur SQL si elle n'est pas déjà enregistrée dans l'historique des migrations.
6. Déployer ensuite le build.

## Vérifications de cette livraison

- Tests automatisés : **255 réussis, 0 échec**.
- Build Vite : non vérifié ; la commande `npm run build` ne trouve pas Vite dans l'installation `node_modules` incomplète de l'environnement de préparation. Vite est bien déclaré dans `package.json` et `package-lock.json` ; lancer `npm ci` avant de reconstruire.
- Aucun changement n'a été exécuté sur le projet Supabase du cabinet.
