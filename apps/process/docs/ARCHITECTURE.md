# Novacab Process — architecture v0.2

## Positionnement

Novacab Process est une application web autonome. Le dépôt et l'interface Novacab ne sont pas modifiés. Pilotage est destiné à être hébergé sur son propre domaine et ouvert également depuis le catalogue des applications Novacab ou par lien contextuel.

## Authentification commune

- Pilotage utilise `@supabase/supabase-js` et `signInWithPassword`.
- Il faut renseigner le même `VITE_SUPABASE_URL` et la même clé publique `VITE_SUPABASE_ANON_KEY` que dans Novacab.
- Les utilisateurs conservent leurs identifiants Novacab ; aucun mot de passe n'est copié.
- Les sessions navigateur restent indépendantes par origine. Le SSO silencieux entre les domaines est un chantier distinct.
- La clé `service_role` est interdite dans le navigateur.

## Frontière de données v0.2

### Données lues depuis Novacab

- `public.team` : uniquement la ligne de l'utilisateur courant, identifiée par `auth_user_id`.
- `public.clients` : projection de l'identifiant, du portefeuille, du nom/raison sociale, du SIREN et du SIRET.

Pilotage ne télécharge pas le JSONB complet `clients.data`, ne charge pas l'annuaire complet des collaborateurs et n'écrit rien dans les tables Novacab.

### Données appartenant à Pilotage

Les missions, étapes, événements, affectations, modèles de parcours, documents, notifications et règles d'automatisation seront stockés dans des tables Pilotage dédiées. Ils ne seront pas ajoutés aux fiches clients Novacab.

## Autorisations

Les requêtes de cette version utilisent la session authentifiée de l'utilisateur et restent soumises aux politiques RLS de Supabase. Les rôles affichés dans le navigateur ne servent jamais à autoriser une lecture ou une écriture. L'état effectif des politiques doit être contrôlé dans le projet Supabase avant d'activer les écritures.

## Communication inter-applications

- Références stables : `clients.id` et `team.id`.
- Lien contextuel : `/?client_id=<id>` ; le paramètre sélectionne un dossier mais ne confère aucun droit.
- Les futurs échanges de données modifiantes devront passer par des fonctions backend contrôlées, avec vérification des droits, journal d'audit et idempotence.

## État v0.2

- Authentification commune par identifiants : préparée.
- Lecture du profil courant : implémentée.
- Lecture minimale du référentiel clients : implémentée.
- Écritures Novacab : aucune.
- Persistance des missions Pilotage : à développer.
- Passerelles métiers : à développer.
- SSO transparent multi-domaines : à développer séparément.
