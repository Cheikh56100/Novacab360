# NOVACAB Facturation 0.8.121

- Corrige le trigger de numérotation commerciale : la fonction ne lit plus `NEW.quote_number` sur `pilotage_invoices`, ce qui provoquait l’erreur PostgreSQL 42703 et empêchait les 29 factures MyUnisoft d’être recréées.
- Corrige également la branche devis afin qu’elle n’accède qu’aux champs de `pilotage_quotes`.
- Charge les adresses des fiches clients depuis `pilotage_client_profiles.legal` et les fusionne avec `clients.data` pour les PDF et les instantanés client.
- Ajoute des tests sur la priorité et la récupération des adresses structurées.
- L’import affiche désormais les premières erreurs détaillées au lieu de ne donner qu’un compteur.
