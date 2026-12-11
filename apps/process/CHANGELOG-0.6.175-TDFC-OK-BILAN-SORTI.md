# 0.6.175 — TDFC OK = bilan sorti

- À l’import du suivi des bilans, les colonnes `TDFC` et `TDFC OK` sont reconnues.
- Les valeurs `OK`, `TDFC OK`, `OK TDFC`, `Oui` ou équivalentes marquent l’exercice comme `Bilan sorti : OUI`.
- Cette preuve TDFC est prioritaire sur les autres libellés d’état.
- Un TDFC OK corrige également un ancien statut `NON` importé à tort.
- Les statuts déjà enregistrés restent inchangés lorsque la ligne source ne porte pas de TDFC OK.
