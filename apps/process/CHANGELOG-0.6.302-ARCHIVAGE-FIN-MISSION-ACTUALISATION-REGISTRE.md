# Novacab Process 0.6.302 — Archivage des fins de mission et actualisation du registre

- Le passage d'une fin de mission au statut « Clôturée » archive automatiquement le dossier client associé dans le registre Novacab.
- L'archivage et le journal de fin de mission sont exécutés dans une même transaction Supabase.
- La réouverture de la même fin de mission restaure le statut antérieur du dossier si l'archive avait été créée par cette fin de mission.
- Ajout du bouton « Actualiser les données » dans le registre client : il relance le chargement paginé de l'ensemble des dossiers accessibles au compte.
- Migration Supabase requise : `20261130_pilotage_fin_mission_archive_client.sql`.
