# NOVACAB AUTO-SAISIE AI — Lot 4

## État de livraison

Lot 4 durcit et raccorde les composants des lots 1 à 3. La branche locale `main` est au même commit que `origin/main` au moment de la comparaison (`cbadbe57c432563f7aa52674f7fe56c848ed08c2`). L’archive Lot 3 et les fichiers du dépôt correspondant ne présentaient aucun écart à l’inventaire initial. Aucun fichier antérieur n’a été supprimé.

La migration `20270211_process_autosaisie_lot4_security.sql` est préparée pour un environnement local/de développement isolé. Elle n’a pas été appliquée en production.

## Sécurité ajoutée

- Les lectures RLS exigent une appartenance active au portefeuille et, pour les données client, l’accès effectif au dossier. Les règles cabinet restent visibles uniquement aux membres actifs du portefeuille.
- Le RPC de profil exige une attestation serveur associée au collaborateur, au dossier, à la société MyUnisoft, à l’horodatage et à l’instantané exact du plan comptable. Il rejette les plans périmés, incomplets, paginés, les comptes sans libellé/état actif explicite, les doublons et l’absence d’un compte 512 actif.
- Le RPC de correction acceptée exige une attestation serveur liée à l’identité, au dossier, au flux et au compte, plus un compte actif du plan versionné et une clé idempotente. L’endpoint qui devrait établir cette attestation est volontairement désactivé : la lecture d’une écriture prouve son état enregistré, mais ne prouve pas l’identité de l’utilisateur MyUnisoft qui l’a validée. Les apprentissages acceptés restent donc bloqués jusqu’à certification d’un événement immuable nominatif; aucune assertion du collaborateur ne peut créer une règle fiable.
- La vérification d’activité exige une preuve référencée et une approbation par une deuxième personne responsable. Le code NAF n’est qu’un indice.
- Le quota IA est réservé atomiquement côté serveur, plafonné à 60 appels/heure, 500/mois et 10 USD/mois par collaborateur/portefeuille. La fonctionnalité IA conserve son double opt-in serveur et ne peut pas proposer/valider un compte.
- Les flux hors périmètre, chèques, remises, espèces, réponses et comptes bancaires restent bloqués ou hors traitement.

## Raccordement MyUnisoft

Le panneau d’intégration peut synchroniser un plan comptable par société autorisée et l’atteste côté serveur avant versionnement. Le chargement utilise l’API officielle de lecture du plan comptable MyUnisoft (`GET /api/v1/account?mode=2`, avec l’en-tête `society-id`). Les champs documentés comprennent notamment identifiant, numéro, libellé et états bloqué/clos; la documentation partenaire décrit aussi la pagination. [Guide partenaire MyUnisoft — plan comptable](https://partners.api.myu.fr/accounting/folder/plan_comptable.html)

Le connecteur ne réalise aucune écriture comptable. La lecture de contrôle d’une écriture existante échoue en mode fermé si l’identifiant, le type, les lignes, le compte sélectionné ou l’équilibre ne correspondent pas aux attentes. Le schéma de réponse réel et la provenance nominative d’une validation doivent être confirmés dans un bac à sable MyUnisoft avant d’autoriser l’apprentissage collaboratif en exploitation. Jusqu’alors, la route de preuve retourne HTTP 503 sans appeler MyUnisoft ni créer d’attestation.

## Recette réalisée

- Extension AUTO-SAISIE : 44 tests réussis.
- Tests ciblés Process (intelligence, collaboration/RLS statique, connecteur, rapprochement et normalisation des plans/comptes) : 31 tests réussis après ajout des contrôles de verrouillage d’apprentissage.
- Scénario PostgreSQL préparé : `supabase/tests/autosaisie_lot4.scenario.sql`, lancé par `supabase/tests/run-autosaisie-lot4-local.sh` avec `DATABASE_URL` pointant vers une base jetable locale. Il couvre rôles, portefeuille croisé, dossiers affectés, preuve requise, privilèges, promotion et revue indépendante.
- Suite Process complète tentée : 722 tests recensés, 690 réussis, 31 échoués et un ignoré. Le workspace ne disposait pas de ses dépendances `@novacab/*`; plusieurs tests de base échouent avec `ERR_MODULE_NOT_FOUND`. D’autres tests statiques préexistants signalent des écarts de contenu UI. Les tests Lot 4 ciblés passent.
- Compilation non certifiée : l’installation npm précédente a échoué lors de la création d’un lien de workspace Windows (`EPERM`), et Vite n’est pas disponible localement. Le build n’a donc pas été présenté comme réussi.
- Test RLS SQL non exécuté : conformément à la décision de rester en recette locale/statique, aucune branche Supabase facturée n’a été créée. `psql`, Docker et un PostgreSQL local n’étaient pas disponibles dans l’environnement. Aucun projet Supabase distant n’a été modifié.
- Aucun fournisseur IA externe n’a été configuré ou activé.

## Inventaire Lot 4

**Nouveaux éléments** : migration Lot 4, helper de normalisation/lecture MyUnisoft, scénario SQL multi-utilisateurs, lanceur local non destructif, tests de données MyUnisoft, documentation Lot 4.

**Éléments modifiés** : connecteur MyUnisoft (attestation du plan et contrôle lecture seule), synchronisation du profil dans l’écran d’intégration, API/tableau d’administration, identité visuelle du tableau, moteur/fixtures de profils de l’extension et tests de collaboration.

**Suppressions** : aucune.

## Reste avant une recette opérationnelle complète

1. Installer le workspace dans un environnement autorisant les liens locaux npm, puis lancer `npm --prefix apps/process run build` et toute la suite `npm --prefix apps/process test`.
2. Exécuter le scénario SQL sur un Supabase local jetable avec les stubs et comparer les rôles/grants au schéma NOVACAB 360 réel.
3. Vérifier les réponses réelles de lecture plan comptable et d’écriture MyUnisoft dans un tenant de test, notamment le marqueur d’écriture de type E et un événement immuable de validation attribuable à l’utilisateur. Le connecteur bloque volontairement toute preuve d’apprentissage tant que ce contrat de provenance n’est pas vérifié et implémenté.
4. Après recette, faire relire la migration et son plan de retour arrière avant toute demande distincte de déploiement.
