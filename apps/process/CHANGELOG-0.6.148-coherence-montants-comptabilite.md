# 0.6.148 — Cohérence des montants de comptabilité

- Ajout de BOX HT dans le bloc Comptabilité — montants mensuels.
- Suppression des montants annuels du bloc Comptabilité, déjà repris dans le récapitulatif annuel.
- Lorsqu'un montant mensuel de comptabilité est modifié, mise à jour cohérente des totaux mensuels et annuels HT/TTC associés, en conservant le ratio TTC/HT existant (20 % par défaut si aucun ratio n'est disponible).
- Le filtre Comptabilité inclut désormais les dossiers renseignés avec BOX HT.
