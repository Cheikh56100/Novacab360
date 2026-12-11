# 0.6.277 — Prévisualisation MyUnisoft persistée en staging

## Périmètre
- Novacab Process uniquement. Novacab Compta n'est pas modifié.
- La prévisualisation des écritures MyUnisoft conserve désormais les écritures reçues dans `process_myunisoft_entries_staging`, avec identifiant externe, dates, journal et payload JSON brut.
- Les enregistrements sont upsertés par portefeuille, société et identifiant externe afin de rendre les relectures idempotentes.
- Les écritures sans identifiant externe stable sont ignorées et signalées dans le bilan de synchronisation.
- Les lots sont enregistrés par paquets de 250 lignes. Le journal de synchronisation conserve le nombre reçu, le nombre enregistré, les comptes/journaux détectés et l'état final.
- L'interface affiche les volumes conservés, les journaux et des indices de présence des comptes 411, 706, 512 et 53. Ces préfixes sont des indicateurs de contrôle uniquement : ils ne constituent pas une règle automatique de qualification des factures ou encaissements.

## Sécurité et limites
- Le staging reste accessible en lecture seule aux responsables autorisés par la politique RLS existante ; l'écriture est réalisée par la fonction Edge avec le service role après contrôle du membre et de son portefeuille.
- Aucun enregistrement `pilotage_invoices` ou `pilotage_receipts` n'est créé ou modifié.
- Aucun calcul de rentabilité n'utilise encore ces écritures. Le rapprochement 411 / 706 / banque et lettrage doit être validé sur une prévisualisation réelle du cabinet avant d'activer la normalisation métier.
- Les règles de ventilation du coût des collaborateurs par client ne sont pas encore alimentées par un suivi de temps : les coûts salariaux annuels disponibles ne suffisent pas à calculer un coût de production client fiable sans clé de répartition.

## Tests
- Tests Node du projet Process : 621 tests exécutés, 620 réussis, 1 ignoré, 0 échec.
- Build Vite non validé : le binaire `vite` n'est pas présent dans les dépendances installées ; `npm ci` n'a pas abouti dans le délai de l'environnement.
