# Fusion de la situation fiscale

- Regroupement des champs de situation fiscale et des paramètres déclaratifs/clôture dans une seule section de la fiche client.
- Conservation des mêmes clés de données (`vat_regime`, `vat_billing_rate`, `vat_periodicity`, `vat_due_day`, `accounting_regime`, `fiscal_year_start`, `fiscal_year_end`, `closing_date`).
- Conservation des composants de saisie et des appels de mise à jour existants : aucune migration SQL requise pour ce regroupement d'interface.
- Suppression de l'affichage en double du secteur d'activité dans la section Activité et classification ; le champ reste disponible dans Situation fiscale.
- Ajout d'un test de non-régression sur le regroupement et la présence des champs.
