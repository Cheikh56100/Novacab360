# Novacab Compta 0.6.1 — Identité juridique et fiscale

- Enrichissement des créations clients par SIREN/SIRET via l’API officielle Recherche d’entreprises.
- Ajout d’un onglet dédié « Identité juridique & fiscale » dans la fiche client.
- Ajout de la forme juridique, du capital, du code NAF/APE, du secteur, des régimes fiscaux et de la catégorie fiscale.
- Ajout de la date de création et des paramètres du premier exercice.
- Aucune migration Supabase : les données sont stockées dans le champ JSON `data` déjà utilisé pour les dossiers.
