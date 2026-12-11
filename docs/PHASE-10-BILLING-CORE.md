# NOVACAB 360 — Phase 10 : facturation et encaissements dans NOVACAB CORE

## Objectif

Mutualiser les règles et l’accès aux données financières communes à NOVACAB Process et NOVACAB Compta, tout en conservant les écrans métier et les contrôles Supabase existants.

## Livré en 0.8.13

- Nouveau package `@novacab/billing`, sans dépendance React ni client Supabase global.
- Calcul commercial partagé : arrondis par ligne, remises, TVA, HT et TTC. La façade historique Process réexporte désormais le calcul commun.
- Dépôt Supabase injecté : consultation des devis, factures et données de recouvrement par portefeuille, avec filtre dossier facultatif.
- Le suivi des encaissements utilise le dépôt commun pour charger factures ouvertes, mouvements bancaires, règlements et paramètres.
- L’enregistrement d’un règlement reste exclusivement délégué à `pilotage_register_receipt` ; la confirmation bancaire à `pilotage_confirm_bank_match`. Les contrôles transactionnels SQL et l’audit restent autoritaires.
- Les fiches clients Process et Compta consultent les devis et factures via le même dépôt.
- Calculs partagés du solde TTC restant dû, des créances échues et validation des paramètres d’un règlement.

## Sources et coexistence historique

Les tables de référence utilisées par le nouveau dépôt sont `pilotage_quotes`, `pilotage_invoices`, `pilotage_receipts`, `pilotage_receipt_allocations`, `pilotage_bank_imports`, `pilotage_bank_transactions` et `pilotage_bank_matches`.

Compta conserve encore l’ancienne table `fee_invoices` dans le module de suivi. Elle est documentée comme source legacy : aucune fusion automatique n’a été réalisée, car il faut d’abord rapprocher les références, montants, statuts et éventuels doublons avec `pilotage_invoices`. Aucune donnée historique n’a été supprimée ou déplacée.

## Sécurité et limites de cette tranche

- Aucun accès direct aux tables d’encaissements n’est ajouté ; le dépôt appelle les RPC existantes pour les écritures.
- La RLS, les politiques de portefeuille, les contrôles de solde et les journaux côté SQL restent les autorités de sécurité.
- Aucun statut de facture émise n’est modifié par ce package.
- Aucune migration Supabase n’a été appliquée et aucune donnée réelle n’a été écrite pendant cette tranche.
- Le parcours de suspension/reprise des honoraires et l’historique tarifaire restent dans les modules existants ; leur mutualisation complète est une étape suivante.

## Vérifications

- Tests unitaires du domaine billing : 6 réussis.
- Suite complète : CORE 66 réussis ; Process 766 réussis et 1 ignoré ; Compta 320 réussis ; aucun échec.
- L’audit de mutualisation indique 106 chemins communs identiques et 59 divergents ; les écarts applicatifs ne sont pas fusionnés automatiquement.
- Build Vite à confirmer dans un environnement disposant de toutes les dépendances npm.
