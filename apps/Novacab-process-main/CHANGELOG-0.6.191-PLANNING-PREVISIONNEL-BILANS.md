# Novacab Process 0.6.191 — Planning prévisionnel des bilans

- Ajout d'une vue « Planning prévisionnel » dans la passerelle existante de suivi des dépôts de bilans.
- Saisie d'une date prévisionnelle de sortie distincte de la date réelle, par dossier et par exercice.
- Affichage des responsables, de la date cible, de la date réelle et de la situation du bilan.
- Indicateurs : dossiers au portefeuille, dates fixées, dates à planifier, bilans terminés et prévisions dépassées.
- L'exercice en cours est désormais sélectionnable pour préparer son planning (ex. bilan 2026 à sortir en janvier 2027).
- Ajout SQL non destructif de `planned_exit_date` ; les données et dates réelles existantes sont conservées.
- Aucun module CFE / Fiscalité ajouté.
