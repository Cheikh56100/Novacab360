# Novacab Compta 0.6.148 — Synchronisation du Registre client et du Suivi bilans

- Avant de charger les lignes du Suivi bilans, Compta appelle la RPC sécurisée `pilotage_sync_suivi_bilans_clients`.
- Les dossiers du portefeuille qui existent dans `public.clients` mais manquent dans `public.pilotage_depots_bilans` sont rattachés, puis le suivi est rechargé.
- Le mécanisme serveur de synchronisation à la création/modification des clients est référencé dans `supabase/process-migrations-reference/20261203_process_sync_clients_suivi_bilans.sql`.
- Cette migration est partagée avec Process 0.6.333 : l'appliquer une seule fois sur la base Supabase commune, pas une fois par logiciel.
- Les lignes existantes ne sont pas écrasées (`ON CONFLICT DO NOTHING`) et la portée est le portefeuille de l'utilisateur actif.
