# Checklist préproduction — Novacab Process

- [ ] Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans Netlify.
- [ ] Vérifier que seules les clés publiques sont exposées dans le bundle.
- [ ] Build Netlify réussi (`npm ci && npm run build`).
- [ ] Connexion / déconnexion testées.
- [ ] Mot de passe oublié et URL de retour testés.
- [ ] Rafraîchissement direct des routes testé (SPA).
- [ ] RLS vérifiées avec administrateur, collaborateur et utilisateur sans accès.
- [ ] Données partagées entre Compta et Process testées.
- [ ] Téléversement / téléchargement de documents testé.
- [ ] Notifications testées.
- [ ] Sauvegarde Supabase vérifiée.
- [ ] Domaine personnalisé et HTTPS vérifiés.
- [ ] Pas de données réelles sensibles dans les environnements de test.
