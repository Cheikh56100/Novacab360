# Novacab Compta 0.6.50 — correction de visibilité des dossiers TVA

## Correction
La grille TVA récupère désormais les paramètres TVA depuis les deux emplacements utilisés par Novacab :
- `clients.data` (`tvaRegime`, `tvaPeriodicite`, `tvaExig`)
- `pilotage_client_profiles.legal` (`vat_regime`, `vat_periodicity`, `vat_due_day`)

Les paramètres présents dans la fiche client partagée sont réinjectés dans les données utilisées par la grille TVA lorsque les anciennes clés `clients.data` sont absentes.

Cela évite qu'un dossier correctement paramétré dans sa fiche client soit exclu de la grille TVA.

## Vérifications
- 157 tests automatisés réussis.
- Archive ZIP vérifiée.
- Compilation Vite complète non exécutée dans cet environnement.
