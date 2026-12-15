# Novacab Process 0.6.330 — Suivi des dépôts de bilans : indicateurs cliquables

## Planning prévisionnel
- Les cinq indicateurs du planning sont désormais des boutons accessibles au clavier et utilisables sur mobile.
- Un clic ouvre le planning avec la liste filtrée : tous les dossiers, dates prévisionnelles fixées, à planifier, terminés ou prévisions dépassées.
- Les filtres secondaires (recherche, collaborateur, CDM et budget) sont réinitialisés à l’ouverture du drill-down afin que la liste corresponde au KPI sélectionné.
- Le filtre « dates prévisionnelles fixées » inclut toutes les lignes ayant une date, y compris les dates dépassées et les bilans terminés, ce qui correspond au total affiché.
- État actif, survol, focus clavier et contraste en thème sombre ajoutés.

## Conservation
- Toutes les modifications de Process 0.6.329 sont conservées : indicateurs clicables du planning général, Pilotage & Performance, Synthèse clients et corrections précédentes.
- Aucun changement de données ou de migration Supabase n’est requis.

## Modèle à reprendre dans Novacab Compta
Reproduire le même comportement pour les KPI pertinents : compteur calculé sur le périmètre visible, clic ouvrant une liste réellement filtrée, remise à zéro des filtres secondaires susceptibles de masquer des résultats, état actif, accessibilité clavier et tests de non-régression. Adapter les statuts et libellés au métier de Compta.
