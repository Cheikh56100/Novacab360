# Novacab Process 0.6.287 — Fiabilisation des montants de budget

- Ajout du taux de TVA facturé au niveau du budget, sans réécriture des historiques.
- Modification du HT : recalcul du TTC avec le taux explicite (20 % appliqué en compatibilité aux anciennes lignes sans taux confirmé).
- Modification du TTC : recalcul inverse du HT, puis mise à jour des totaux annuels concernés.
- Modification du taux : recalcul des TTC à partir des HT enregistrés.
- Validation du taux entre 0 et 100 %, calculs arrondis au centime.
- Ajout de tests unitaires sur les conversions HT/TTC, les taux et le calcul de paie.

La migration SQL `20270202_process_client_budgets_vat_rate.sql` doit être appliquée avant le déploiement. Les lignes historiques restent à `NULL` tant que leur taux n'a pas été confirmé ; l'application conserve le comportement historique à 20 % pour leur affichage/calcul jusqu'à validation.
