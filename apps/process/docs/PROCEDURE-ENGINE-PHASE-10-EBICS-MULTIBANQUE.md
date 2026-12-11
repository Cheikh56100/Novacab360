# Phase 10 — suivi EBICS multi-banques (version 0.6.47)

## Fonctionnement
- Chaque banque d'un client est une procédure EBICS distincte.
- Chaque procédure bancaire possède cinq étapes indépendantes, son statut, son responsable, ses justificatifs et son historique via le moteur générique.
- Le statut et la date d'activation sont propres à chaque banque.
- Les banques supprimées sont conservées comme entrées historiques inactives.
- L'index unique empêche les doublons de banque pour un même client.

## Reprise initiale
Le tableau transmis le 12/11/2026 est intégré comme source d'import. L'import est déclenché explicitement par un utilisateur authentifié, apparie les clients par SIREN dans les clients visibles de son portefeuille et ignore les lignes sans correspondance. La procédure RPC est atomique et reste soumise aux politiques RLS.

Les banques marquées « Validé » sont reprises comme installées et leurs cinq étapes comme réalisées, sans inventer de dates. La ligne « Banque ? — Supprimée » de BOUCHERIE SERAS est conservée comme banque inactive, avec étapes non applicables. Les dates d'activation restent vides, car elles ne figuraient pas dans le tableau source.

## Migration
`20261216_pilotage_ebics_per_bank.sql` ajoute des colonnes à `pilotage_procedures`, un index anti-doublon et une RPC d'import. Elle ne modifie aucune table Novacab partagée (`clients`, `team`, `portefeuilles`) et ne supprime aucune donnée.

La migration doit être examinée puis appliquée par l'administrateur Supabase avant l'import. Aucune migration n'est exécutée par cette livraison.

## Volumétrie du tableau source
- 48 dossiers clients distincts.
- 53 lignes bancaires au total.
- 52 banques marquées validées / actives.
- 1 banque supprimée conservée en historique.

L'import ne présume pas que les clients existent tous dans le portefeuille connecté : il les apparie par SIREN et signale les lignes sans correspondance.
