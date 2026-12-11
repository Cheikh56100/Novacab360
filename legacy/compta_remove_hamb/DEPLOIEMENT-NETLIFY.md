# Déploiement Netlify — Novacab Compta 0.6.48

- Build command : `npm ci && npm run build`
- Publish directory : `dist`
- Variables nécessaires : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
- Le fichier `netlify.toml` contient la configuration du build, les redirections SPA et les en-têtes.
- Ne jamais exposer `service_role` dans une variable `VITE_`.

La suite de tests automatisés est lancée avec `npm test`.
