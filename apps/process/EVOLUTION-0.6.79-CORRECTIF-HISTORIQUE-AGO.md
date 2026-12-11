# Novacab Process 0.6.79 — Correctif historique AGE / AGO

- Restaure la prise en compte des AGO historiques déjà tenues avant le workflow de double validation.
- Réserve la validation administrative en quatre yeux aux procédures créées ou nouvellement clôturées dans le nouveau workflow.
- Applique la compatibilité aux indicateurs, à la répartition par collaborateur et au rapport global.
- Ne modifie ni ne supprime les données en base : le marqueur `_validationRequired` est porté dans le JSON du dossier lors des prochaines sauvegardes.

Les anciennes procédures avec le statut `tenue` sont traitées comme historiques si elles ne portent pas encore ce marqueur. Toute nouvelle clôture au statut `tenue` active explicitement la double validation.
