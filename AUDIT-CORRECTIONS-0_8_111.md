# NOVACAB 0.8.111 — corrections isolées

## Périmètre
- Correction de l'isolation multi-portefeuilles de NOVACAB Temps.
- Aucun changement appliqué à une instance Supabase distante.
- Aucune modification de l'installation locale de l'utilisateur.

## Modifications
- Le dépôt NOVACAB Temps exige désormais un `portefeuille_id` explicite.
- Les lectures de semaines filtrent les temps, absences et validations par portefeuille.
- Les suppressions et invalidations filtrent également par portefeuille.
- L'upsert de validation utilise la clé de conflit `owner_id,portefeuille_id,week_start`.
- Une migration SQL remplace l'unicité historique par une unicité par portefeuille et ajoute des index adaptés.
- Des triggers SQL vérifient qu'un collaborateur dispose d'une adhésion active au portefeuille lors de l'insertion ou du changement de portefeuille.

## Vérifications effectuées
- Tests NOVACAB Temps : 16/16 réussis (11 tests métier existants + 5 tests dépôt).
- Compilation Vite / exécution navigateur : non validées dans cet environnement.
- Migration SQL : préparée uniquement, non appliquée.

## Déploiement
La migration `20261218143000_novacab_temps_portfolio_isolation.sql` doit être examinée puis appliquée dans un environnement de test avant toute production. Vérifier également qu'aucune contrainte de même nom ou migration ultérieure ne modifie cette table.

## Vérification complémentaire — migration SIREN

Les copies actives de la migration `20270119_novacab_siren_required_and_unique.sql` dans `apps/Novacab-compta-main` et `apps/Novacab-process-main` sont identiques octet pour octet. La divergence observée concerne uniquement les copies historiques sous `compta_remove_hamb` et `legacy/compta_remove_hamb`, qui conservent une ancienne signature RPC avec l'ordre des paramètres différent. Elles sont à traiter comme archives et ne doivent pas être utilisées comme source de migration active.
