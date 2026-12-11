# Novacab Process 0.6.256 — Lisibilité du calendrier et du formulaire

- Correction de la cause de l'affichage invisible : les styles du planning dépendaient de variables CSS (`--surface`, `--border`, `--text`, etc.) qui ne sont pas définies dans la feuille globale de Process.
- Ajout de styles explicites pour les surfaces, bordures, champs, focus et actions du formulaire de création/modification.
- Rétablissement des bordures du calendrier, de l'en-tête des jours, des cases de dates et des événements.
- Ajout des variantes sombres pour préserver la lisibilité en mode nuit.
- Aucun changement de schéma Supabase ni de logique métier.
