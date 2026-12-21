# NOVACAB 360 – Lot 2 : moteur de devis (0.8.164)

- Ajout de l'espace Devis dans le dossier prospect.
- Assistant en quatre étapes : modèle, offre, enregistrement/version, signataires.
- Lignes de prestations mensuelles, exceptionnelles et annuelles, quantités, prix HT et TVA par ligne.
- Masquage individuel des lignes et masquage des blocs de présentation.
- Remise mensuelle explicite, modalité de règlement, périodicité et notes.
- Calculs arrondis au centime par ligne, totaux mensuel/exceptionnel/annuel et HT/TVA/TTC.
- Aperçu imprimable construit depuis les données.
- Enregistrement des instantanés versionnés dans `ldm_prospect_quote_versions` et snapshot courant sur `ldm_prospects`.
- Cycle brouillon → envoyé → accepté, avec acceptation disponible uniquement après l'envoi.
- Migration Supabase additive, RLS par cabinet, aucun DROP/DELETE.

## Limites explicites
- Le catalogue paramétrable des tarifs et modèles par cabinet, l'éditeur riche complet et la génération PDF persistée dans Storage ne sont pas encore livrés.
- L'étape signataires affiche les coordonnées existantes sans inventer ni permettre encore la sélection d'un dirigeant issu d'un registre d'entités.
- L'acceptation est une action interne explicite ; l'acceptation externe par lien/portail reste à construire.
- Le build Vite n'a pas été exécuté dans cet environnement faute de dépendances installées. Les tests Node du module sont exécutés.
