# 0.6.261 — Correction cohérence complétude registre / fiche client

- Centralisation du calcul de complétude utilisé par le registre et la fiche client.
- Prise en compte des champs structurés et des anciennes données `clients.data` avec les mêmes règles.
- Exclusion des valeurs indicatives / placeholders (« À renseigner », « Auto-détection », etc.).
- Les lignes vides de contacts et dirigeants ne gonflent plus le taux.
- Tests de non-régression ajoutés.
