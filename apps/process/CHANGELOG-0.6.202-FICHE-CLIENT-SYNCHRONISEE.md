# Novacab Process 0.6.202 — fiche client synchronisée

- La fiche client reste la source fonctionnelle commune pour les onglets Entreprise, Finances, Contacts & suivi et Fiche client.
- Ajout d'une actualisation temps réel du profil `pilotage_client_profiles` et des données `clients` afin que les modifications effectuées dans Novacab Compta soient visibles dans Process sans ressaisie.
- Actualisation de secours au retour sur la fenêtre.
- Les données restent partagées via le même `client_id` et `portefeuille_id` dans Supabase.
