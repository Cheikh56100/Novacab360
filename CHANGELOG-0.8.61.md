# NOVACAB 360 — 0.8.61 — Habilitations individuelles et activation unifiée

## Gestion des droits
- Ajout de la gestion des autorisations logicielles individuelles depuis les vues Utilisateurs & droits et Collaborateurs.
- Les droits individuels ne peuvent être activés que si le logiciel est déjà accordé au cabinet.
- Les profils inactifs ne peuvent pas recevoir de modification d’habilitation individuelle.
- Correction des valeurs de rôles proposées pour correspondre aux rôles réellement supportés par le modèle NOVACAB.

## Invitations et activation
- Unification du suivi des invitations Super Admin et Admin cabinet dans `process_platform_user_invitations`.
- La RPC d’attachement d’une invitation cabinet crée atomiquement le suivi et l’audit d’invitation.
- Correction de l’ordre d’activation : la RPC vérifie le marqueur d’invitation avant que celui-ci soit retiré des métadonnées Auth.
- Renforcement du contrôle Super Admin : seul `team.role = super_admin` confère ce privilège, pas une valeur dans `team.roles`.

## Vérifications
- Suite complète `npm run test:all` : 1 456 réussis, 1 ignoré, 0 échec (89 Core, 755 Process, 531 Compta, 28 Portal, 2 UI, 44 Auto-Saisie, 6 Suivi Avis, 1 Suivi AGO).
- Build Vite non exécuté : dépendance Vite absente dans l’environnement local (`vite: not found`).
- Migration SQL appliquée sur le projet Supabase central.
- Edge Functions contrôlées : `novacab-platform-invite-team-member` v3 et `novacab-invite-team-member` v20, JWT obligatoire.
