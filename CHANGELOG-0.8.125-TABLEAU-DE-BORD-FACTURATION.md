# NOVACAB Facturation 0.8.125 — Tableau de bord et filtres de consultation

## Navigation
- Ajout d’un onglet principal « Tableau de bord ».
- Renommage de l’entrée « Devis & factures » en « Facturation ».
- Conservation de l’espace « Encaissements ».

## Facturation
- Filtres de liste des factures par client et par famille de mission.
- Réinitialisation des filtres et compteur de résultats.
- Les familles reconnues sont les dix familles NOVACAB déjà utilisées dans les documents.

## Tableau de bord
- Indicateurs : chiffre d’affaires HT et TTC, encaissements de la période, encours clients et factures en retard.
- Sélecteur d’exercice et période personnalisée.
- Évolution mensuelle du chiffre d’affaires HT.
- Répartition du chiffre d’affaires par mission et par client.
- Calcul net des avoirs ; exclusion des brouillons et factures annulées du chiffre d’affaires.
- Encours calculé après déduction des règlements et des avoirs liés.

Aucune migration Supabase n’est requise : les données proviennent des tables existantes de facturation et d’encaissements.
