# NOVACAB Facturation 0.8.131 — Grand livre client et téléchargements

## Évolutions
- Nouvel onglet « Grand livre client » avec filtre client et période.
- Présentation chronologique des factures émises et des règlements affectés.
- Colonnes date, référence, libellé, débit, crédit et solde progressif.
- Accès direct à la facture PDF depuis chaque mouvement.
- Cases de sélection individuelles et sélection de toutes les factures filtrées.
- Export Excel limité à la sélection.
- Impression groupée des factures sélectionnées, avec une facture par page ; le navigateur permet d'enregistrer le lot en un seul PDF.
- L'action « Ouvrir » reste disponible pour télécharger/imprimer une facture individuellement.

## Notes
- Le grand livre s'appuie sur `pilotage_invoices` et `pilotage_receipt_allocations`, sans nouvelle migration.
- Le PDF groupé utilise une vue imprimable générée côté navigateur ; il faut choisir « Enregistrer au format PDF » dans la boîte de dialogue d'impression.
