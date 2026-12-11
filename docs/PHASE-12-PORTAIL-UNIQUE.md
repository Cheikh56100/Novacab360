# NOVACAB 360 — Phase 12 : portail unifié et authentification commune

Version initiale : **0.8.22**.

## Objectif de cette tranche

Créer un premier portail web NOVACAB 360 qui centralise l'authentification Supabase et présente les espaces selon le profil actif rattaché à `public.team`.

## Livré dans cette tranche

- Nouvelle application `apps/portal` dans le monorepo.
- Connexion et réinitialisation de mot de passe via le client Supabase partagé `@novacab/database`.
- Session surveillée avec `@novacab/auth`.
- Vérification du rattachement du compte à `public.team` via `auth_user_id`.
- Refus d'accès au portail si aucun profil actif n'est rattaché.
- Espace Compta proposé aux profils actifs.
- Espace Process et raccourcis Suivi Avis / AGE-AGO proposés aux rôles `admin` et `super_admin`.
- Liens configurables par `VITE_PROCESS_URL` et `VITE_COMPTA_URL`.
- Scripts `dev:portal` et `build:portal` ajoutés à la racine.

## Limites explicites

Cette tranche est un portail de lancement et un premier point d'authentification partagé. Elle ne constitue pas encore une autorisation serveur centralisée : la visibilité des cartes est une présentation côté navigateur. Chaque application doit continuer à vérifier les droits et chaque table/RPC doit rester protégée par RLS et contrôles serveur.

Le partage de session Supabase entre les trois applications exige qu'elles soient servies sur la même origine (même protocole, hôte et port), avec le même projet Supabase et le même stockage de session. Des domaines distincts ne partagent pas le stockage local du navigateur.

Les bases Vite sont maintenant configurables par `VITE_BASE_PATH`, lu depuis les fichiers `.env` de chaque application. Les références au logo public utilisent `import.meta.env.BASE_URL`. Le déploiement multi-chemins (`/`, `/process/`, `/compta/`) et ses règles de réécriture serveur restent à configurer sur l'hébergeur ; ils ne sont pas encore validés en production. Des URLs sur des origines distinctes ne fourniront pas un SSO automatique.

## Sécurité

- Aucune clé `service_role` dans le navigateur.
- Aucune migration ni écriture Supabase distante dans cette tranche.
- La requête `team` ne lit que les informations nécessaires au portail.
- Les rôles ne sont pas considérés comme une frontière de sécurité suffisante côté client.
- Les profils de rôle autre que `admin` / `super_admin` ne voient pas la carte Process dans le portail initial ; la matrice détaillée des permissions d'administration reste à intégrer dans une tranche suivante.

## Construction et hébergement

- Portail : `VITE_BASE_PATH=/`, `VITE_PROCESS_URL=/process/`, `VITE_COMPTA_URL=/compta/`.
- Process : `VITE_BASE_PATH=/process/`.
- Compta : `VITE_BASE_PATH=/compta/`.
- Publier les trois dossiers `dist` sous la même origine et configurer le serveur pour servir chaque `index.html` sur son chemin, y compris les routes `#/...`.
- En environnement actuel, laisser `VITE_BASE_PATH=/` pour conserver les déploiements historiques à la racine.

La compilation Vite de la nouvelle application portail n'a pas pu être exécutée dans l'environnement de préparation (dépendances Vite non installées ; tentative d'installation interrompue par expiration). La syntaxe JSX/JS et les tests automatisés sont vérifiés ; la compilation Windows reste une étape de recette.

## Recette à effectuer

1. Connexion avec un compte collaborateur actif : Compta visible, Process non proposé.
2. Connexion avec un compte administrateur actif : Compta et Process visibles.
3. Compte sans ligne `team` : accès au portail refusé.
4. Profil inactif : accès au portail refusé.
5. Déconnexion depuis le portail : session Supabase terminée.
6. Vérifier le SSO sur la même origine après finalisation du routage multi-chemins.
