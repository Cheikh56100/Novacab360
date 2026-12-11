# Évolution — diagnostic de synchronisation Novacab (Process uniquement)

- Ajout d'un diagnostic non nominatif sur la vue d'ensemble de Novacab Process.
- Distingue le nombre de lignes clients effectivement renvoyées par Supabase (donc déjà soumises à RLS) du nombre conservé après le filtre complémentaire par rôle dans Process.
- Affiche la résolution de la ligne `team`, le rôle/statut Novacab, l'identification du portefeuille et les compteurs EBICS issus de `administration.tools.ebicsBanks`.
- Aucun changement dans Novacab, aucune modification de policy RLS, aucune clé privilégiée côté navigateur et aucune écriture dans les données clients.
- Le diagnostic est une observation de la session courante : il ne permet pas de déduire le nombre total de dossiers masqués par RLS.

## Vérifications

- `npm test` : 366 tests, 365 réussis, 1 ignoré, 0 échec.
- `npm run build` non exécuté : la dépendance locale `vite` n'est pas présente dans l'environnement de vérification.
