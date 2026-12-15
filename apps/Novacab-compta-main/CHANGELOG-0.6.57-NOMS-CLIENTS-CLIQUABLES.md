# Novacab Compta 0.6.57 — accès aux fiches clients depuis les modules

## Modifications
- TVA & Fiscalité : le nom du dossier dans la grille TVA ouvre directement sa fiche client.
- Social : les noms des dossiers sont cliquables dans la vue d'ensemble, l'affectation des gestionnaires, le suivi mensuel, la checklist de bilan et les dossiers hors périmètre.
- Juridique : les noms des clients ouvrent leur fiche depuis les demandes juridiques et le suivi AGE / AGO.
- Navigation réutilisée : ouverture de la fiche client existante, sans créer de nouvelle route ni modifier les données.
- Style discret avec état au survol et focus clavier.

## Vérifications
- 173 tests automatisés réussis.
- Diagnostics de syntaxe JSX : 0 pour les cinq fichiers modifiés.
- Archive ZIP vérifiée.
- Compilation Vite complète non exécutée dans cet environnement.
- Aucune migration SQL nécessaire.
