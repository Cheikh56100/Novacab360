# Novacab Process 0.6.216 — Centre de notifications

- La cloche ouvre désormais un panneau de notifications sans naviguer vers « Alertes & blocages ».
- Lecture des notifications personnelles depuis la table partagée `public.notifications` via `user_id`.
- Compteur des notifications non lues.
- Marquage individuel et global comme lu (`lu`, `read_at`).
- Actualisation à l'ouverture, par Supabase Realtime et par contrôle périodique.
- Les pages et notifications métier propres aux modules restent conservées.
- Ajout d'un script SQL en lecture seule pour vérifier les droits RLS/GRANT avant mise en production.

À vérifier après déploiement : lecture et mise à jour avec un compte collaborateur réel. Aucun droit Supabase de production n'est modifié par cette version.
