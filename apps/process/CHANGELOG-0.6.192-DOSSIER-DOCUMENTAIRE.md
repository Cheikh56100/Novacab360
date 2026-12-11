# Version 0.6.192 — Dossier documentaire clients

## Ajouts
- Nouvelle passerelle « Dossier documentaire » accessible depuis le menu principal et depuis la fiche client.
- Dossier permanent commun à toutes les années et checklist annuelle indépendante par exercice.
- Statuts : À compléter, En cours, Conforme, Non applicable.
- Commentaires, pièces jointes privées, date et auteur de dernière modification.
- Historique des modifications alimenté automatiquement par un trigger Supabase.
- Champs complémentaires pour les personnes concernées par les CNI et les KPI client (CA, SR, CF, projeté).
- Exports PDF et Excel par client, cabinet, chef de mission et collaborateur.
- Périmètre limité aux dossiers actifs. Les rapports chef de mission s'appuient sur l'affectation chef de mission et les rapports collaborateur sur l'affectation collaborateur ; l'affectation directeur de mission n'est pas utilisée.

## Règle de validation
Aucune validation du chef de mission n'est demandée. Une personne autorisée qui renseigne un élément « Conforme » suffit à le considérer comme traité. L'auteur et la date sont conservés dans l'historique.

## Installation
1. Déployer le contenu du ZIP.
2. Dans Supabase SQL Editor, exécuter `MIGRATION-0.6.192-DOSSIER-DOCUMENTAIRE.sql`.
3. Recharger Novacab Process et ouvrir « Dossier documentaire ».

Les pièces jointes sont stockées dans le bucket privé `documentary-checklists` et sont servies par URL signée temporaire.
