# Déploiement Netlify — Novacab Process 0.6.280

## Configuration du site
- Base directory : vide (racine du projet)
- Build command : `npm ci && npm run build`
- Publish directory : `dist`
- Node : 20 (défini dans `netlify.toml`)

## Variables d'environnement
Créer dans Netlify → Site configuration → Environment variables :
- `VITE_SUPABASE_URL` : URL du projet Supabase
- `VITE_SUPABASE_ANON_KEY` : clé publique anon/publishable du même projet Supabase que l'autre application

Ne jamais exposer `service_role`, une clé secrète ou un mot de passe dans le navigateur, dans un fichier `.env` commité ou dans une variable `VITE_*`.

## Fonctions Supabase côté serveur
Les fonctions Edge ne sont pas déployées par Netlify. Leur inventaire, les commandes de déploiement et les secrets serveur requis sont décrits dans `../DEPLOIEMENT-SUPABASE-EDGE-FUNCTIONS.md`. Pour Process, les fonctions actuellement appelées par le frontend sont `process-myunisoft` et `process-platform-invite-user`.

## Déploiement
1. Décompresser cette archive dans un dépôt Git dédié ou connecter le dépôt contenant cette application.
2. Créer un site Netlify et sélectionner la racine de cette application comme base directory.
3. Ajouter les deux variables Supabase ci-dessus pour les contextes Production et Deploy Previews.
4. Déployer. Netlify exécutera `npm ci && npm run build` et publiera `dist`.
5. Dans Supabase → Authentication → URL Configuration, ajouter l'URL Netlify de production et les domaines personnalisés à Site URL / Redirect URLs selon le flux d'authentification utilisé.
6. Tester connexion, déconnexion, réinitialisation du mot de passe, rafraîchissement direct d'une route, lecture/écriture des dossiers et permissions avec plusieurs rôles.

## Deux applications
Déployer Compta et Process comme deux sites Netlify distincts. Elles doivent utiliser le même projet Supabase uniquement si c'est bien le projet partagé configuré actuellement. Les politiques RLS doivent être vérifiées avant ouverture aux utilisateurs.

## Important
Cette archive contient la configuration de déploiement. Elle ne déploie pas les migrations SQL, les Edge Functions, les secrets serveur ou les paramètres Supabase. Le fichier `.env.example` ne contient que les deux variables publiques nécessaires au navigateur. Ne lancez aucune migration en bloc : appliquer uniquement les migrations validées et sauvegarder la base avant toute modification.
