# NOVACAB 360 — Phase 13 : déploiement unifié et parcours d'authentification

Version : **0.8.23**.

## Objectif

Préparer un seul site web hébergeant le portail, Process et Compta sur la même origine afin que les trois clients Supabase partagent la session stockée par le navigateur.

## Livré

- `npm run build:unified` construit successivement le portail, Process et Compta avec les bases `/`, `/process/` et `/compta/`.
- Les trois dossiers `dist` sont assemblés dans un seul dossier `dist/` publiable : portail à la racine, Process sous `/process/`, Compta sous `/compta/`.
- Le fichier `dist/_redirects` fournit les replis SPA Netlify pour chaque application.
- Le `netlify.toml` racine utilise le monorepo et publie le résultat consolidé. Il utilise `npm install` car le dépôt ne contient pas encore de lockfile racine ; ne pas remplacer par `npm ci` avant d'avoir établi et validé ce lockfile.
- Le portail traite maintenant les événements `PASSWORD_RECOVERY` et les invitations `invited_by_platform` : il propose la création du mot de passe, et n'appelle `process_activate_invited_team_member` que pour une invitation de plateforme.
- Après activation d'une invitation, le profil `team` est relu afin de tenir compte du statut mis à jour.

## Authentification et sécurité

- Les trois applications continuent d'utiliser le même projet Supabase et le même stockage de session Supabase JS.
- Le SSO automatique n'est effectif que lorsque les trois chemins sont publiés sous le même protocole, hôte et port.
- Les cartes du portail restent une aide de navigation, pas une frontière de sécurité. Process, Compta, RLS et RPC conservent leurs propres contrôles.
- Aucune migration ni écriture Supabase distante n'est réalisée par cette phase.
- Aucune clé `service_role` ni secret serveur ne doit être ajouté aux variables `VITE_*`.

## Déploiement Netlify cible

1. Créer un site Netlify unique dont le base directory est la racine du monorepo.
2. Utiliser le `netlify.toml` racine (build command `npm install --no-audit --no-fund && npm run build:unified`, publish `dist`).
3. Définir `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les mêmes valeurs publiques que les applications actuelles.
4. Déployer d'abord sur une URL de préproduction et vérifier `/`, `/process/` et `/compta/`.
5. Tester connexion portail → ouverture Process → retour Compta sans nouvelle connexion, puis déconnexion depuis le portail.
6. Ne basculer les domaines actuels qu'après validation de la recette et confirmation des URL de redirection Supabase Auth.

## Recette obligatoire

- Les trois applications chargent leurs assets sans 404 sous leurs chemins respectifs.
- Un collaborateur actif voit Compta et n'obtient pas l'accès Process par un simple accès direct à `/process/`.
- Un administrateur actif voit les deux espaces ; les autorisations restent contrôlées dans l'application et par RLS/RPC.
- Un lien de réinitialisation reçu par e-mail ouvre le portail et permet de définir un nouveau mot de passe.
- Une invitation de plateforme impose la création du mot de passe puis l'activation serveur attendue.
- La session reste partagée entre les trois chemins sur la même origine.
- La déconnexion invalide la session dans les autres espaces.

## Limites

La configuration de build et les réécritures sont préparées pour Netlify, mais aucun déploiement Netlify ni changement des domaines de production n'est effectué par cette archive. Le SSO réel ne pourra être déclaré validé qu'après la recette sur une même origine.
