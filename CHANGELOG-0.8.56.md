# Version 0.8.56 — Comptes rendus PDF des réunions

## Ajustements
- Suppression du formulaire de rédaction manuelle des comptes rendus dans « Réunions du cabinet ».
- Transformation de cet espace en bibliothèque de comptes rendus PDF, sur le même fonctionnement que « Ressources du cabinet ».
- Ajout d’un emplacement de dépôt PDF avec titre et date de réunion.
- Consultation par URL signée temporaire, remplacement et archivage réservés au management.
- Fichiers stockés dans le bucket privé `novacab-cabinet-resources`, dans un sous-dossier dédié aux réunions du portefeuille.
- Ajout des colonnes `file_name` et `storage_path` à `novacab_cabinet_meetings`.

## Vérifications
- Tests ciblés du portail : 7/7 réussis.
- Transpilation JSX TypeScript : 0 diagnostic.
- Migration Supabase appliquée.
- Build Vite non exécuté (dépendances non installées dans l’environnement).
