# Novacab Process 0.6.52 — Statuts Novacab et couverture des procédures

## Référentiel client
- Le bridge lit maintenant `clients.data.statutDossier` et `clients.data.responsable_id` en lecture seule.
- Les dossiers sans statut explicite restent considérés comme actifs, conformément au comportement historique de Novacab.
- Les dossiers `inactif` et `transfert` restent consultables mais ne sont pas proposés à la création d'une nouvelle procédure.

## Suspension automatique
- La migration `20261220_pilotage_active_client_coverage.sql` ajoute le statut interne `suspended` aux procédures génériques.
- Lorsqu'un dossier Novacab passe d'`actif` à `inactif` ou `transfert`, les procédures génériques `draft`, `in_progress` ou `blocked` sont suspendues et leur statut précédent est conservé.
- Lorsqu'il redevient `actif`, le statut antérieur est restauré.
- Les étapes, commentaires et ajouts de pièces jointes sont bloqués pendant la suspension. La consultation et la suppression explicite restent possibles.
- Les procédures terminées, annulées ou archivées ne sont pas modifiées.
- Les tables Novacab partagées `clients`, `team` et `portefeuilles` ne sont jamais modifiées par Pilotage. Le trigger sur `clients` ne fait qu'actualiser les procédures Pilotage.

## Rapports de couverture
- Les dénominateurs sont calculés à partir des dossiers `actif` du référentiel Novacab accessible sous RLS.
- Les dossiers sont répartis par collaborateur via `clients.data.responsable_id` → `team.id` → `team.auth_user_id`.
- Le rapport affiche le total du cabinet et les lignes par collaborateur.
- Un dossier ne compte qu'une fois par catégorie. Plusieurs banques EBICS sur le même dossier ne gonflent pas le numérateur.
- EBICS est couvert lorsqu'au moins une banque est validée et active. Les autres catégories du moteur générique sont couvertes lorsque la procédure est terminée.
- Les procédures suspendues ne sont jamais comptées comme couvertes.
- Les modules autonomes stockés dans d'autres tables (par exemple LCB-FT et lettres de mission) ne sont pas encore intégrés à ces ratios et nécessitent un raccordement métier distinct.

## Migration
Appliquer `supabase/migrations/20261220_pilotage_active_client_coverage.sql` après les migrations précédentes du moteur de procédures. La migration est additive et n'a pas été exécutée par l'assistant.

## Vérifications locales
- 219 tests automatisés réussis.
- Syntaxe des fichiers JS/JSX modifiés contrôlée avec TypeScript `transpileModule`.
- Build Vite non validé dans cet environnement (binaire `vite` absent).
- Aucune connexion au Supabase du cabinet, aucune migration ni opération de données n'a été exécutée.
