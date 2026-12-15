# NOVACAB COMPTA 0.6.40 — Harmonisation visuelle globale

## Objectif
Décliner dans Novacab Compta l'identité visuelle de l'espace Budget de Novacab Process : palette bleu nuit / vert canard, fonds gris très clair, surfaces blanches, bordures fines, cartes arrondies, hiérarchie typographique et composants de saisie homogènes.

## Modifications
- Création d'une feuille de style transversale `src/novacab-design-system.css` chargée après les styles historiques.
- Harmonisation des titres de pages, cartes KPI, panneaux, boutons, champs, filtres, onglets et tableaux.
- Harmonisation des tableaux fiscaux TVA, IS, IR, CFE et CVAE, en conservant leur logique métier et leurs données.
- Déclinaison des couleurs de navigation et des états actifs.
- Adaptation responsive et prise en charge du thème sombre.
- Aucune modification du schéma SQL, des données métier ou des règles de synchronisation.

## Périmètre
La feuille transversale s'applique à tous les écrans de Novacab Compta, y compris portefeuille clients, fiches clients, planning, révision, fiscalité, social, juridique, temps, suivi, administration, documents, budgets et bilans. Les composants métier conservent leurs comportements spécifiques.
