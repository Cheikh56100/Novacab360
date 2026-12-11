# Novacab Process 0.6.185 — Refonte du cockpit Suivi des dépôts de bilans

## Interface
- Recomposition de la vue générale autour d'un exercice de référence clairement sélectionné.
- Filtrage par année, chef de mission, collaborateur et situation budgétaire.
- Indicateur principal : nombre de dossiers encore présents dans le portefeuille pendant l'exercice choisi, en appliquant la date de sortie Novacab.
- Séparation claire des bilans sortis, restant à sortir et à confirmer.
- Deux tableaux de répartition dédiés : chef de mission et collaborateur, avec les volumes et la situation des budgets.
- Accès direct aux dossiers depuis les lignes des tableaux de répartition.
- Le registre des dossiers reprend le même exercice et les mêmes filtres.
- Styles adaptés aux thèmes clair et sombre et aux petits écrans.

## Exports
- Excel : ajout de la feuille « Par collaborateur », ajout des indicateurs de présence budgétaire et prise en compte de l'exercice sélectionné, y compris historique.
- PDF : synthèse plus lisible, filtres explicites, présence des budgets, répartition par chef de mission et collaborateur, registre des dossiers.
- Les exports restent alignés sur les filtres visibles dans le suivi.

## Règles de données
- Un dossier sorti pendant l'année N reste compté jusqu'à N-1 inclus et est exclu à partir de N.
- « Budget rattaché » et « Bilan inclus dans la mensualisation » sont deux notions distinctes.
- Aucune migration ni modification de données Supabase.
