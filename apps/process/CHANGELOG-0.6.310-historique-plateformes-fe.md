# Novacab 0.6.310 — Historique des plateformes FE

- Ajout d'un historique append-only des plateformes choisies par dossier.
- Enregistrement automatique à chaque création ou modification de `pa_platforms`, `pa_name` ou `pa_chosen_by_client`.
- Photographie initiale à la date d'application de la migration, clairement identifiée comme état initial et non comme historique antérieur.
- Consultation de la chronologie depuis le détail du suivi Facturation électronique.
- Lecture limitée aux membres actifs du portefeuille (ou super-administrateur) ; écritures réservées au trigger serveur.

Migration Supabase : `20270206_pilotage_fe_platform_history.sql`. À appliquer une seule fois sur le projet Supabase partagé par Process et Compta, avant le déploiement des interfaces.
