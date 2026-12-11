# Novacab 0.6.209 — Outils administratifs et imports

- Correction de la fonction `pilotage_list_opening_team` : qualification explicite de `ldm_prospects.id` pour supprimer l'erreur SQL « column reference id is ambiguous ».
- Outils administratifs : EBICS et facturation électronique modifiables dans Novacab Compta, consultables dans Novacab Process.
- Lettres de mission : gestion dans Novacab Process, consultation seule dans Novacab Compta.
- Lettres exceptionnelles : gestion dans Novacab Compta, consultation seule dans Novacab Process.
- EBICS dans Process : retrait des actions « Gérer les banques », « Gérer » et des champs de motif d’absence. Les exports restent disponibles.
- Suppression des commandes de reprise/import de tableaux Excel dans les outils administratifs et le suivi des bilans. Les exports PDF/Excel sont conservés.

Migration Supabase : appliquer `supabase/migrations/20261123_pilotage_opening_team_ambiguous_id_fix.sql` sur le projet partagé.
