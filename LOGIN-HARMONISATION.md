# Harmonisation des pages de connexion NOVACAB

## Périmètre livré

Les écrans de connexion de NOVACAB 360, NOVACAB Compta et NOVACAB Process reprennent une identité commune inspirée de la maquette HTML fournie : panneau gauche navy/cyan, carte de connexion claire/translucide, typographie Manrope, points forts en cartes vitrées, états responsive et navigation entre les trois applications.

## Fichiers modifiés

- `apps/portal/src/App.jsx`
- `apps/portal/src/styles.css`
- `apps/portal/public/novacab-mark.png` (logo officiel réutilisé depuis Compta)
- `apps/Novacab-compta-main/main.jsx`
- `apps/Novacab-compta-main/styles.css`
- `apps/Novacab-process-main/src/main.jsx`
- `apps/Novacab-process-main/src/styles.css`

Les feuilles de style partagent les mêmes variables et règles de présentation. Le sélecteur inférieur navigue vers `/`, `/compta/` et `/process/`. Un bouton permet de basculer le thème clair/sombre; le thème sombre suit également la préférence système par défaut. Les champs mot de passe disposent d'une commande afficher/masquer.

## Authentification

Les fonctions d'authentification existantes ont été conservées : connexion, demande d'inscription lorsqu'elle existe, récupération du mot de passe, activation d'invitation et création/confirmation du mot de passe. Aucun changement de configuration Supabase, de schéma ou de politique RLS n'a été effectué.

## Vérifications réalisées

- Analyse syntaxique JSX/JS des trois fichiers avec le compilateur TypeScript : OK.
- `npm run test:portal` : 5/5 réussis.
- `npm run test:process` : 751 réussis, 1 ignoré, 0 échec.
- `npm run test:compta` : 180 réussis, 2 échecs préexistants liés à des chemins de tests qui pointent vers des fichiers absents dans l'archive fournie (`src/clients/clientBillingRules.js` et `src/main.jsx`). Aucun de ces chemins n'a été modifié dans ce travail.
- La compilation Vite et le rendu navigateur n'ont pas pu être vérifiés : l'installation des dépendances a expiré dans cet environnement et aucun lancement navigateur n'a été effectué.

## Déploiement

L'archive contient les sources modifiées. Aucun push GitHub, déploiement Netlify ou changement Supabase n'a été effectué.
