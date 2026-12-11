# Novacab Process 0.6.338

- Fermeture des POP conservée dans localStorage pour garantir la persistance après actualisation sur le navigateur.
- Synchronisation de la fermeture avec Supabase pour la persistance du compte entre appareils, via la table `novacab_pop_dismissals` (migration déjà fournie dans la version POP précédente).
- Une fermeture ne supprime pas l'annonce du centre POP.
