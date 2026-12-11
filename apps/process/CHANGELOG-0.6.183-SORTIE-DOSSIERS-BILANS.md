# Novacab Process 0.6.183 — Date de sortie et périmètre annuel des bilans

- Le suivi des bilans récupère le statut et la date de sortie déjà présents sur le dossier Novacab.
- Un dossier dont la date de sortie tombe en 2025 reste inclus dans les exercices antérieurs (dont 2024), mais est exclu du périmètre 2025 et des exercices suivants.
- Les totaux annuels, synthèses par CDM, retards, exports Excel et PDF respectent le même périmètre.
- L'historique des exercices antérieurs n'est pas supprimé. La fiche conserve l'information de statut et de date de sortie.
- Les dossiers inactifs/transférés/archivés sans date de sortie valide déclenchent un avertissement et restent provisoirement dans le suivi afin d'éviter une exclusion erronée.
- Aucune donnée ni structure Supabase n'est modifiée : la date est lue depuis le champ `dateSortie` du dossier Novacab.
