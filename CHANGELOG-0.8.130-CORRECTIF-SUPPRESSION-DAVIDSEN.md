# NOVACAB Facturation 0.8.130 — Correctif suppression DAVIDSEN

- Correction de la suppression des 28 factures de test importées depuis MyUnisoft.
- Cause identifiée : la suppression directe depuis le navigateur était bloquée par l'absence de politique RLS DELETE sur `pilotage_invoices`; Supabase pouvait ainsi ne supprimer aucune ligne.
- Ajout d'un RPC contrôlé côté base : réservé aux responsables autorisés du portefeuille, limité aux factures `source_system = myunisoft_excel` dont le client est DAVIDSEN.
- Le RPC refuse la suppression si une facture possède une affectation de règlement, un rapprochement bancaire, un prévisionnel ou un contrôle de rapprochement associé.
- Correction des choix de statut : l'interface ne propose plus `Émise` pour une facture déjà `Envoyée`, transition explicitement interdite par la règle métier.
- Aucun document n'a été supprimé pendant la préparation de cette version.
