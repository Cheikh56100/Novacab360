# Novacab Process 0.6.297

- Correctif de compatibilité TVA : déclaration unique de `LEGACY_VAT_REGIMES`, incluant `Non applicable` et les anciens régimes réels.
- Évite l'erreur esbuild `The symbol "LEGACY_VAT_REGIMES" has already been declared` lors d'une fusion de la liste des anciennes valeurs.
