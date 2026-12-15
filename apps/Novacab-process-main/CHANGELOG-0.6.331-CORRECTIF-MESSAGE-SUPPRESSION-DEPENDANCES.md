# Novacab Process 0.6.331 — Message de blocage de suppression lisible

## Correction
- Le message PostgreSQL de suppression qui contenait une liste JSONB brute (`count` / `table`) est désormais converti en liste française lisible.
- Les tables connues disposent d'un libellé métier ; le nom technique reste visible entre parenthèses pour faciliter le diagnostic.
- Les retours à la ligne sont conservés dans le bandeau d'erreur afin que chaque dépendance apparaisse sur sa propre ligne.
- Le blocage reste strict : aucune dépendance n'est supprimée ou contournée automatiquement. L'utilisateur doit traiter les données dans leurs modules, puis relancer la procédure.
- Aucun changement de migration SQL ou de Supabase.

## Vérification réalisée
- `npm test` : 738 réussis, 0 échec, 1 ignoré (739 tests).
- `node --check src/clientDeletionErrors.js` : OK.
- Test ciblé : liste JSONB normale, liste échappée, erreur ordinaire et intégration du formateur à l'interface : OK.
- `npm run build` : non exécuté, car `vite` n'est pas installé dans l'environnement (`vite: not found`).
