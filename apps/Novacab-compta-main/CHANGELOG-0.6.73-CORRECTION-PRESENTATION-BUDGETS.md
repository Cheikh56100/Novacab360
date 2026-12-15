# Novacab Compta 0.6.73 — Correction de la présentation Budgets

## Problème corrigé
La page Budgets utilisait le composant React partagé avec Novacab Process, mais les règles CSS de ce composant n’étaient pas présentes dans la feuille de styles de Novacab Compta. Le navigateur affichait donc les éléments avec un rendu partiellement natif (boutons, filtres, tableau et espacements non stylés).

## Correctif
- Ajout des styles complets du tableau Budgets depuis la feuille de styles de Novacab Process 0.6.242.
- Alignement du bandeau, des cartes KPI, des filtres, des onglets, du tableau compact, des lignes dépliables et des blocs de détail.
- Conservation des trois onglets interactifs : Tableau des budgets, Exports, Indicateurs.
- Aucun changement de logique métier, de données, de Supabase, de RLS ou d’Edge Function.
- Novacab Process n’est pas modifié.
