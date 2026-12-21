# NOVACAB 360 — 0.8.60

## Invitations sécurisées depuis les espaces de gestion

- Ajout du formulaire d’invitation dans « Utilisateurs & droits » du Super Admin, avec sélection du cabinet actif et du rôle.
- Ajout du formulaire d’invitation dans « Collaborateurs » pour l’administrateur du cabinet.
- Raccordement aux Edge Functions serveur existantes pour les administrateurs de cabinet.
- Déploiement de `novacab-platform-invite-team-member` pour les Super Admins : contrôle de rôle côté serveur, refus des cabinets suspendus, création Auth, fiche `team` en attente, suivi d’invitation et journal d’audit.
- Le navigateur ne reçoit jamais la clé `service_role`. Le parcours de création du mot de passe et d’activation reste celui déjà en place.
- Ajout de tests de non-régression sur les deux parcours d’invitation.

## Vérifications

- Tests complets du monorepo : 1 453 réussis, 1 ignoré, 0 échec.
- Analyse syntaxique JSX du portail : 0 diagnostic.
- Déploiement Edge Function : actif, version 2.
- Build Vite complet non exécuté : dépendances locales absentes.
