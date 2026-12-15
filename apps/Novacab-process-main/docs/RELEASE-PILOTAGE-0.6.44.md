# Novacab Process — version 0.6.44

## Phase 7 — rapports programmés

- Programmations mensuelles, trimestrielles et annuelles.
- Périmètres : cabinet, portefeuille, client et collaborateur.
- Activation, pause, réactivation et suppression des programmations.
- Identification des échéances à traiter et calcul des périodes calendaires complètes.
- Historique des instantanés KPI générés, avec période, horodatage et auteur.
- Migration additive `20261214_pilotage_scheduled_reports.sql` et politiques RLS limitées au portefeuille de l'utilisateur.

## Limites opérationnelles

La génération d'un instantané est déclenchée dans l'application par un utilisateur connecté et utilise uniquement les données renvoyées sous RLS. Cette phase n'installe pas de tâche planifiée serveur, de générateur de fichiers en arrière-plan, ni de service d'envoi e-mail. Ces éléments nécessitent un ordonnanceur/Edge Function et une configuration de distribution côté Supabase.

Aucune migration n'a été exécutée sur le projet Supabase réel.
