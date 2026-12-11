# NOVACAB PROCESS 0.6.98 — Honoraires comptables

## Fiche client > Finances
- Remplacement de l'ancien historique financier (CA, résultats, capitaux propres, bilan et endettement) par une rubrique dédiée aux honoraires comptables.
- Saisie de la mensualisation, périodicité, honoraires comptables annuels HT/TTC, dates d'effet et de révision, statut et observations.
- Rubrique paie activable par dossier, avec honoraires mensuels HT/TTC et annualisation automatique sur 12 mois.
- Récapitulatif annuel HT/TTC et équivalent mensuel HT calculés à partir des montants saisis.

## Cockpit financier
- Ajout d'un onglet Honoraires comptables consolidant les données des fiches clients.
- Indicateurs annuels HT/TTC, honoraires mensualisés HT, nombre de dossiers avec paie et total annuel de paie HT.
- Tableau par client distinguant mensualisation, paie, comptabilité et total annuel.

## Supabase
- Migration `20261230_pilotage_client_fees.sql` ajoutant les colonnes JSONB `honoraires` et `client_knowledge` si elles sont absentes.
- Rechargement du cache PostgREST après migration.
- Aucune donnée de facturation existante n'est modifiée.
