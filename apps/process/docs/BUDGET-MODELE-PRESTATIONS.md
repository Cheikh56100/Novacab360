# Nouveau modèle de prestations budgétaires — limites de reprise

Le lot 5 ajoute un modèle versionné, sans supprimer ni modifier les données de `process_client_budgets`.

Codes de prestations :
- `comptabilite` : mensuel ;
- `box` : mensuel ;
- `paie` : mensuel, quantité = nombre de bulletins mensuels ;
- `bilan` : annuel ;
- `ag_ago` : annuel, indépendant du bilan.

Chaque version porte une `effective_from`, une éventuelle `effective_to`, une quantité et un prix unitaire HT. Toute activation, modification ou désactivation passe par `process_set_client_budget_service()` avec une date d'effet obligatoire. Les versions antérieures restent conservées et un événement append-only enregistre les changements.

Calcul annuel :
- services mensuels : quantité × prix unitaire HT × 12 × prorata des jours actifs ;
- services annuels : quantité × prix unitaire HT × prorata des jours actifs.

**Aucune reprise automatique de `bilan_ag_ht` n'est faite.** Ce champ historique agrège deux prestations distinctes ; le diviser en deux montants sans source comptable fiable reviendrait à inventer des tarifs. Le nouvel écran devra demander une ventilation confirmée ou conserver le montant historique en lecture seule jusqu'à régularisation.
