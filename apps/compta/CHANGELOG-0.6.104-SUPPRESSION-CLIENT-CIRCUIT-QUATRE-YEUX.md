# Novacab Compta 0.6.104 — Suppression définitive centralisée dans Process

- Retrait du bouton de suppression définitive inopérant de la fiche client Compta.
- La demande et la validation à quatre yeux sont pilotées depuis Novacab Process, application d'administration du portefeuille.
- La migration de sécurité correspondante est référencée dans `supabase/process-migrations-reference/20270126_process_client_permanent_delete_four_eyes.sql` et doit être exécutée une seule fois sur la base Supabase partagée.
