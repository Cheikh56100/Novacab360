# NOVACAB Facturation 0.8.126 — Correctif du tableau de bord

- Correction de la requête de lecture des règlements : `pilotage_receipts` ne possède pas de colonne `invoice_id`.
- Le tableau de bord lit désormais uniquement les colonnes réellement présentes dans `pilotage_receipts`.
- L'affectation d'un règlement à une facture reste portée par `pilotage_receipt_allocations` et `pilotage_bank_matches`; aucune modification du schéma ni des données n'est nécessaire.
