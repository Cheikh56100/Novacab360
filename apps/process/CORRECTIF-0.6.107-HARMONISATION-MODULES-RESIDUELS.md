# Novacab Process 0.6.107 — Harmonisation Dark Premium

## Périmètre
Correctifs de présentation ciblés sur les modules identifiés dans les captures utilisateur :
- Suivi des bilans : KPI, onglets, panneaux, tableaux, formulaires, fenêtres d'import et états vides.
- Inventaire collaborateur : cartes statistiques, registre, champs, filtres, badges et boutons.
- Départ collaborateur : formulaire de départ, cartes de synthèse, contrôles de restitution et traçabilité.
- Administration : contraste renforcé sur les indicateurs de synthèse.
- Portefeuille clients : contraste des libellés et métadonnées des raccourcis de synthèse.

## Approche
Les styles sont centralisés dans `src/styles.css` en surcharge du thème métier historique, sans modifier les composants, les règles métier, les requêtes Supabase ou les données.
Les documents destinés à l'impression et les aperçus PDF conservent leur présentation claire.

## Supabase
Aucune migration requise.
