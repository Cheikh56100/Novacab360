# Novacab Process 0.6.306 — suivi EBICS signatures et motifs

- Ajout des compteurs distincts de mandats restant à signer par les clients et par les experts-comptables dans le registre EBICS.
- Cases à cocher de signature client et expert visibles directement dans le tableau, par banque.
- Le motif d’absence EBICS est retiré du tableau pour réduire sa largeur et se gère désormais depuis l’onglet « Banques & EBICS » de la fiche client. Les données existantes restent dans `pilotage_ebics_coverage`.
- Le nom du client dans le registre ouvre directement sa fiche client.
- Les rapports PDF et Excel affichent séparément les restes à signer client et expert, y compris dans les synthèses par CDM.
- Aucun changement de schéma SQL ni migration Supabase.

## Contrôles

- Tests unitaires ciblés des compteurs, rapports et présentation : réussis.
- Tests complets : voir le compte rendu de livraison.
- Build Vite non exécuté dans cet environnement (binaire `vite` absent).
