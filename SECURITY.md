# Sécurité — NOVACAB 360

## Signalement

Ne publiez jamais de jeton, mot de passe, clé privée, export de données cabinet ou capture contenant des informations confidentielles dans une issue publique. Transmettez tout signalement sensible par un canal privé aux responsables du dépôt.

## Règles de contribution

- Ne jamais committer de fichier `.env`, de clé privée, de secret API ou de clé Supabase `service_role`.
- Les variables `VITE_*` sont publiques côté navigateur : elles ne doivent contenir que des paramètres et clés explicitement conçus pour être publics.
- Les secrets MyUnisoft, Yousign, SharePoint et autres intégrations doivent rester dans les secrets de fonctions serveur / Edge Functions.
- Toute table contenant des données cabinet doit avoir des politiques RLS adaptées et testées.
- Toute fonction PostgreSQL `SECURITY DEFINER` doit fixer explicitement un `search_path` sûr et vérifier l'utilisateur, le portefeuille et les habilitations nécessaires.
- Les migrations doivent être relues et appliquées d'abord dans un environnement de préproduction.
- Les changements de schéma destructifs, suppressions et migrations de données nécessitent une sauvegarde vérifiée et un plan de retour arrière.

## Contrôles de livraison

La CI doit réussir l'installation reproductible, l'audit des dépendances, toutes les suites de tests et le build unifié avant fusion. Les déploiements de production doivent être déclenchés séparément après recette.

## Configuration publique Supabase

- Utiliser `VITE_SUPABASE_PUBLISHABLE_KEY` pour les nouveaux déploiements.
- `VITE_SUPABASE_ANON_KEY` reste accepté temporairement pour compatibilité.
- Une clé `sb_publishable_...` est publique et peut être incluse dans le bundle navigateur ; une clé `sb_secret_...` ne doit jamais l'être.
