# Évolution 0.6.104 — Identité visuelle Dark Premium

## Objectif

Déployer une identité graphique sombre et cohérente sur l'ensemble de Novacab Process, selon l'option 3 validée : fond bleu nuit, surfaces bleu profond, navigation anthracite et accents turquoise.

## Changements

- Refonte globale de la navigation latérale, de la barre supérieure et des écrans principaux.
- Harmonisation des panneaux, cartes KPI, formulaires, onglets, tableaux, alertes et boutons.
- Refonte de l'écran de connexion et des écrans de chargement.
- Conservation des états métier et des comportements existants ; aucun changement de schéma Supabase.
- Amélioration de la section « Évolution historique des honoraires » : marges accrues, titre et description séparés du tableau, cellules plus hautes, colonnes mieux respirantes, lignes alternées et meilleure lisibilité des montants.

## Palette

- Fond général : `#0b1220`
- Navigation : `#101c2d`
- Surface : `#121e30`
- Surface secondaire : `#18263a`
- Bordures : `#293b52`
- Texte : `#edf4fb`
- Texte secondaire : `#a4b3c5`
- Accent turquoise : `#28d3c5`

## Vérifications

- Tests Node : 362 réussis, 0 échec, 1 ignoré.
- Build Vite non exécuté : le binaire `vite` n'est pas installé dans l'environnement (`node_modules` absent). Installer les dépendances avec `npm ci`, puis exécuter `npm run build`.
- Aucune migration Supabase requise pour cette évolution graphique.
