# Novacab Process 0.6.156 — Correction des affectations et annulation de création

- Les colonnes CDM et Collaborateur du comparatif Budget sont alimentées depuis les affectations de la fiche client Novacab (`chefMissionName`, puis `directeurMissionName`, puis `responsableName` pour le CDM ; `responsableName` pour le collaborateur).
- Les anciennes valeurs de CDM présentes dans les lignes de budget issues d'Excel ne pilotent plus l'affichage ni le filtre CDM.
- La création d’un budget enregistre également le CDM actuellement affecté au dossier.
- Un budget vide peut être supprimé via « Annuler la création du budget », après confirmation. Seule la ligne de budget est supprimée ; le dossier Novacab et ses affectations restent intacts. Le bouton disparaît dès qu’un montant est renseigné.
