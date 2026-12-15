# Novacab Normal 0.5.2 — Création de clients

## Changements

- Harmonisation de la liste Création de clients avec le rendu de Novacab Process : hauteur du panneau, barre de recherche et état vide centré.
- Recherche par SIREN (9 chiffres) ou SIRET (14 chiffres) via l'API publique Recherche d'entreprises (`https://recherche-entreprises.api.gouv.fr`).
- Préremplissage de la dénomination, SIREN/SIRET, nom commercial, forme juridique, activité, code NAF/APE, adresse du siège, complément d'adresse, code postal, ville, pays, date de création, statut administratif, tranche d'effectif et dirigeants retournés par l'API.
- Tous les champs préremplis restent modifiables manuellement. Les informations publiques doivent être vérifiées avant enregistrement.
- Ajout des champs de budget demandés : NB PAIE, P.U PAIE HT, PAIE HT, COMPTA HT, BILAN+AG MENSUEL HT, TOTAL COMPTA MENSUEL, TOTAL PAIE+COMPTA MENSUEL, ANNUEL PAIE HT, ANNUEL COMPTA HT, ANNUEL COMPTA+PAIE HT, ANNUEL COMPTA TTC, ANNUEL COMPTA+PAIE TTC.

## Migration requise

Appliquer `supabase/migrations/20261123_novacab_prospect_enrichment_budget.sql` dans le SQL Editor Supabase avant d'utiliser les nouveaux champs. Cette migration est additive (`ADD COLUMN IF NOT EXISTS`) et ne supprime aucune table ni aucune donnée.

## Vérifications

- `npm test` : 42 tests réussis.
- `npm install` a dépassé le délai disponible dans l'environnement de préparation ; le build Vite n'a donc pas pu être exécuté ici.
- Aucun test n'a été réalisé contre le vrai projet Supabase. La recherche API publique est codée côté navigateur ; son fonctionnement dépend de la disponibilité de l'API et du navigateur.
