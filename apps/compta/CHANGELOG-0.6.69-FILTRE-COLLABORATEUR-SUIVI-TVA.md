# Novacab Compta 0.6.69 — Filtre collaborateur du suivi TVA

## Ajouts
- Ajout du filtre « Collaborateur » dans la grille « Suivi des déclarations » TVA.
- Options limitées aux collaborateurs actifs ayant au moins un dossier dans le périmètre déjà affiché, triées par ordre alphabétique français.
- Reconnaissance prioritaire de l’affectation par identifiant (`collaborateur_id`, puis `responsable_id`) ; rapprochement par nom normalisé uniquement pour les anciens dossiers sans identifiant.
- Ajout de l’option « Non affecté » pour les dossiers sans collaborateur actif reconnu.
- Cumul du filtre avec le régime, le jour d’exigibilité et le tri ; les compteurs, indicateurs et pied de tableau restent calculés à partir des dossiers affichés.
- Retour automatique à « Tous » lorsque le collaborateur sélectionné n’a plus de dossier dans la liste de dossiers TVA.

## Technique et périmètre
- Calcul isolé dans `src/vatCollaboratorFilter.js` et tests automatisés dédiés.
- Aucun changement aux statuts des cellules, aux écritures Supabase ou aux règles de périmètre d’accès.
- Ajustement responsive de la barre de filtres dans `src/styles.css`.
