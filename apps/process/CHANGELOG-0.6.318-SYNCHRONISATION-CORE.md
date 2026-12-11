# Novacab PROCESS 0.6.318 — Fiabilisation de la synchronisation

- Écriture atomique du JSON maître `clients.data` et des champs partagés de `pilotage_client_profiles` via `novacab_sync_client_profile`.
- Fonction SQL `SECURITY INVOKER` : les contrôles RLS existants restent applicables.
- Actualisation temps réel déclenchée sur tous les événements `clients` (`INSERT`, `UPDATE`, `DELETE`) avec relecture autoritaire plutôt qu'un patch local partiel.
- Migration partagée : `supabase/migrations/20270207_novacab_atomic_client_sync.sql`.

La migration doit être appliquée une seule fois sur le projet Supabase commun aux deux applications.
