# Audit ciblé de l'intégration Novacab — Pilotage v0.2

## 1. Éléments observés dans le dépôt Novacab fourni

### Référentiel clients

Le fichier `src/components-refactored/core.js` décrit explicitement `public.clients` avec les colonnes `id`, `data` (JSONB) et `portefeuille_id`. La fonction `loadClientsFromSupabase()` charge actuellement `id, data, portefeuille_id` et reconstruit les objets métier à partir de `data`.

Pilotage v0.2 ne reprend pas ce chargement complet. Il demande une projection limitée à :

- `id`
- `portefeuille_id`
- `data->>nom`
- `data->>raisonSociale`
- `data->>siren`
- `data->>siret`

Aucune fiche complète, donnée financière, note interne, information sociale ou autre champ du JSONB n'est téléchargé par cette passerelle.

### Collaborateurs et comptes

Le même fichier décrit `public.team` et les colonnes `id`, `nom`, `email`, `role`, `roles`, `statut`, `portefeuille_id`, `manager_team_id` et `auth_user_id`.

Pilotage lit uniquement la ligne liée à l'utilisateur authentifié (`auth_user_id = auth.uid()`), avec les champs nécessaires à l'identification du profil et du cabinet. Il ne charge pas l'annuaire complet des collaborateurs.

### Authentification

Novacab utilise `@supabase/supabase-js` et le client Supabase du projet. Pilotage réutilise le même projet Supabase via `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis `signInWithPassword`. Les mots de passe ne sont ni exportés ni copiés.

Le dépôt contient aussi une fonction `nfi-sso-handoff` et une migration `20260904_nfi_sso_handoff.sql`, mais elles sont nommées et conçues pour l'intégration NFI. Elles ne sont pas réutilisées comme mécanisme SSO de Pilotage sans audit spécifique.

## 2. Sécurité et périmètres

Les migrations fournies contiennent plusieurs générations de politiques RLS. Par exemple :

- `supabase/v724-perimetre-dossiers-strict.sql` définit une lecture des clients limitée au Super Admin ou au périmètre métier/affectation.
- `disable-client-access-rights-collaborators.sql` décrit une stratégie différente, où un membre actif d'un portefeuille peut lire les clients de ce portefeuille.
- `supabase/v712-stabilisation-droits-affectations.sql` définit la lecture des lignes `team` pour l'utilisateur lui-même, les membres de son portefeuille ou le Super Admin.

Ces fichiers sont des éléments du dépôt, pas une preuve des migrations effectivement appliquées sur le projet de production. L'état réel des politiques doit être vérifié dans Supabase avant toute écriture ou toute automatisation.

Règle appliquée dans Pilotage v0.2 :

1. Authentification avec la session de l'utilisateur.
2. Utilisation exclusive de la clé publique `anon` côté navigateur.
3. Lecture des tables par le client Supabase normal.
4. Aucune clé `service_role`, aucun accès privilégié backend, aucun contournement de RLS.
5. Aucune opération INSERT, UPDATE ou DELETE sur les tables Novacab.
6. Si les policies refusent une lecture, Pilotage affiche l'erreur au lieu d'élargir le périmètre.

## 3. Contrat de lien contextuel

Un accès depuis une fiche Novacab pourra ouvrir :

`https://pilotage.votre-domaine.fr/?client_id=<identifiant-client>`

Ce paramètre ne donne aucun droit d'accès. Après authentification, Pilotage recherche le client dans la liste renvoyée par RLS. Si l'utilisateur ne peut pas le lire, aucune fiche n'est affichée.

## 4. État de la tranche v0.2

- Connexion au même projet Supabase : code préparé, configuration d'environnement requise.
- Profil collaborateur courant : lecture seule.
- Référentiel clients : lecture seule, projection minimale.
- Données de missions : pas encore créées.
- Écriture dans Novacab : aucune.
- Migration SQL : aucune à appliquer pour cette tranche.

## 5. Contrôles à faire sur l'environnement réel

Dans le Dashboard Supabase du projet Novacab, vérifier :

- que les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` correspondent au projet actuellement utilisé par Novacab ;
- que les policies effectives de `public.team` autorisent l'utilisateur à lire sa propre ligne ;
- que les policies effectives de `public.clients` filtrent bien les clients selon le périmètre attendu ;
- que l'URL de Pilotage sera ajoutée aux URL autorisées d'authentification/redirection avant le déploiement ;
- que les journaux Supabase ne révèlent pas de données plus larges que celles attendues.

## 6. Requête de contrôle des politiques réellement installées

À exécuter en lecture seule dans le SQL Editor Supabase du projet concerné, avant tout élargissement d'accès :

```sql
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('clients', 'team')
order by tablename, policyname;
```

Cette requête permet de comparer l'état réellement installé avec les migrations présentes dans le dépôt. Les politiques permissives s'additionnent selon les règles PostgreSQL : il faut donc examiner l'ensemble des politiques de chaque table, pas seulement la dernière migration connue.
