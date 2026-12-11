# Novacab Process 0.6.131 — Correctif contrainte PA

- Suppression de la contrainte SQL qui empêchait d'enregistrer `pa_registered = true` tant qu'un nom de plateforme ou une validation n'était pas renseigné.
- L'inscription à l'annuaire est désormais enregistrable indépendamment du choix ou de la validation de la plateforme.
- Le contrôle applicatif correspondant a également été assoupli.
- Aucune donnée existante n'est supprimée.
- Appliquer la migration `20270105_pilotage_fe_pa_registration_constraint_fix.sql` dans Supabase.
