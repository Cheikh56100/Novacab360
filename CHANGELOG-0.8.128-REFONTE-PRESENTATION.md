# NOVACAB Facturation 0.8.128 — Refonte de présentation

## Périmètre
Refonte visuelle cohérente des écrans Tableau de bord, Facturation et Encaissements, sans modification des règles métier, des calculs, du schéma Supabase ni des modèles PDF.

## Changements
- Création d'une feuille de style partagée `experience.css` importée par les trois écrans.
- Hiérarchie des titres et en-têtes harmonisée, largeur de lecture maîtrisée, espacements et bordures uniformisés.
- Cartes KPI plus lisibles, chiffres tabulaires et mise en évidence sobre des retards.
- Graphiques et répartitions du tableau de bord clarifiés.
- Navigation par onglets harmonisée avec états actifs lisibles.
- Formulaires, filtres, champs et boutons normalisés avec états de focus accessibles.
- Tableaux plus professionnels : en-têtes contrastés, alignement, séparateurs fins, survol discret et conteneurs à défilement horizontal.
- Mise en page responsive pour tablette et mobile, notamment les indicateurs, formulaires, onglets et tableaux.
- Les PDF de factures/devis/avoirs ne sont pas modifiés.

## Vérifications
- 32 tests Node réussis.
- Transpilation JSX de BillingPage.jsx, DashboardPage.jsx et CollectionsPage.jsx réussie.
- Archive ZIP contrôlée.
- Build Vite non exécuté : dépendances absentes de l'environnement.
- Aucune migration Supabase nécessaire.
