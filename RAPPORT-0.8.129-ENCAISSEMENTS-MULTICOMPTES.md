# NOVACAB Facturation 0.8.129 — Encaissements guidés et multi-comptes

## Évolutions
- Saisie guidée à partir d'une facture ouverte du client sélectionné.
- Affichage du TTC, du déjà encaissé et du solde restant.
- Préremplissage du montant avec le solde restant, modifiable pour un règlement partiel.
- Contrôle empêchant d'enregistrer un montant supérieur au solde restant.
- Paiements par virement, prélèvement, espèces, carte, chèque ou autre.
- Sélection obligatoire d'un compte bancaire pour virement, prélèvement, carte et chèque ; sélection d'une caisse pour les espèces.
- Gestion des comptes bancaires et caisses dans les paramètres du portefeuille.
- Historique des règlements enrichi du compte destinataire.
- Conservation du mécanisme atomique existant d'affectation aux factures et de mise à jour du statut payé/partiellement payé.

## Base de données
Migration à appliquer : `supabase/migrations/20261219100000_novacab_facturation_collection_accounts.sql`.
Elle crée `pilotage_collection_accounts`, ajoute `bank_account_id` aux règlements, applique RLS par portefeuille et ajoute le RPC `pilotage_register_receipt_with_account` qui contrôle le type de compte puis appelle le mécanisme de règlement existant.

## Vérifications
- Tests Facturation + package Billing : 34 réussis, 0 échec.
- Build Vite non exécuté : dépendance `vite` absente dans l'environnement (`vite: not found`).
- Migration appliquée au projet Supabase « Pilotage Cabinet comptable » (région eu-west-1).
- Vérification SQL post-migration : table des comptes présente, colonne `bank_account_id` présente, RPC présent et RLS activée.
- Le contrôle Supabase signale des avertissements SECURITY DEFINER préexistants sur d’autres fonctions (162 fonctions concernées) ; le nouveau RPC est en SECURITY INVOKER.
- Aucune migration historique n'a été réappliquée.
