# Rapport de vérification — NOVACAB Facturation 0.8.127

## Fonctionnel
Les champs Rubrique / famille et Période facturée sont désormais des listes déroulantes dans l'éditeur de devis et de facture. Les 10 familles de missions sont proposées. Les périodes couvrent janvier à décembre sur une plage glissante de huit années (cinq années passées, année courante et deux années à venir) ; une ancienne valeur non standard reste affichée pour préserver les documents existants.

Les listes Devis et Factures proposent les filtres combinables : client, mission, date d'émission début/fin, statut, recherche par référence ou nom de client. Le filtre devis propose également les prospects.

## Contrôles
- 32 tests Node réussis.
- Transpilation JSX de BillingPage.jsx réussie.
- Archive ZIP contrôlée.
- Aucune migration Supabase nécessaire.
- Build Vite non exécuté dans cet environnement.
