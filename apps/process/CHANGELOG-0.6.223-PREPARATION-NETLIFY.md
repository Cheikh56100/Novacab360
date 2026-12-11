# Novacab Process 0.6.223 — préparation Netlify

- Ajout de `netlify.toml` : commande `npm ci && npm run build`, publication de `dist`, Node 20.
- Ajout de la redirection SPA pour les routes React.
- Ajout des en-têtes HTTP de base et du cache adapté aux ressources statiques.
- Ajout de `.env.example` et de la documentation de déploiement.
- Variables attendues : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
- Aucun secret serveur ni clé `service_role` ne doit être exposé dans le navigateur.
