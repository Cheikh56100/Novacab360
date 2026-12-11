# Novacab Compta 0.6.34 — Refonte TVA & Fiscalité

## Interface
- Refonte de la navigation fiscale en six familles lisibles : toutes les obligations, TVA, impôts directs, taxes locales, taxes spécifiques et autres taxes.
- Refonte de la grille TVA : indicateurs synthétiques, filtres mieux structurés, année de suivi, colonne dossier fixe et cellules de statut plus lisibles.
- Refonte du choix « Contrôlé et validé / Contrôlé non validé » et du panneau de remarque.

## Paramètres TVA synchronisés
- Modification du régime CA3 / CA12 depuis la grille.
- Modification du jour d’exigibilité et de la périodicité depuis la grille.
- Enregistrement dans `clients.data` (`tvaRegime`, `tvaExig`, `tvaPeriodicite`) et dans `pilotage_client_profiles.legal` (`vat_regime`, `vat_due_day`, `vat_periodicity`).
- Ajout de la périodicité annuelle dans la fiche client pour le régime CA12.
- Mise à jour des dates d’échéance des déclarations de l’exercice affiché, pour le régime sélectionné.
- Rechargement des données client à l’ouverture de TVA & Fiscalité et écoute des changements clients en temps réel.

## Vérifications
- 124 tests Node réussis.
- Analyse syntaxique JSX de `src/main.jsx` et `src/clients/ClientProfilePage.jsx` réussie via TypeScript.
- Le build Vite n’a pas pu être exécuté dans cet environnement : les dépendances locales étaient incomplètes et l’installation npm a expiré.
