# NOVACAB Temps

Nouveau module de saisie individuelle des temps de travail, conçu pour le monorepo NOVACAB 360.

## Règles fonctionnelles
- Base indicative : 7 h par jour ouvré, soit 35 h par semaine.
- Les absences déclarées réduisent le temps attendu du jour concerné.
- Le dépassement de l'objectif est accepté et affiché séparément ; l'application ne qualifie pas automatiquement ce dépassement d'heures supplémentaires au sens légal.
- Chaque collaborateur saisit et valide lui-même sa semaine. Aucun visa de responsable n'est requis.
- Une semaine validée peut être rouverte automatiquement par une nouvelle saisie ou une modification de ses temps/absences.

## Lancement
`npm --prefix apps/novacab-temps run dev` puis ouvrir `http://localhost:5179/`.

Depuis le portail unifié, lancer `npm run dev:local` à la racine puis ouvrir `http://localhost:5175/temps/`. Le chemin `/temps/` et le relais HMR sur le port 5175 sont activés automatiquement uniquement dans ce mode.

## Tests
`npm --prefix apps/novacab-temps test`

## Déploiement unifié
Le build racine `npm run build:unified` construit l'application sous `/temps/`.

Les données sont persistées dans Supabase via les tables créées par la migration `20261217010000_novacab_temps.sql`. Les policies RLS limitent les lignes à l'utilisateur authentifié propriétaire de chaque saisie.

Les saisies client sont rattachées aux clients NOVACAB et aux missions actives via `client_id` et `mission_task_id`. Les activités internes sont isolées des clients et restent non facturables.

## Source de vérité pour la rentabilité
`novacab_time_entries` est le référentiel unique des temps. Une saisie n'entre dans la rentabilité de NOVACAB Process que lorsque le collaborateur a validé sa semaine dans `novacab_time_week_validations`. Une semaine validée mais incomplète reste comptabilisée ; son caractère incomplet demeure visible dans NOVACAB Temps. Les activités internes ne sont pas imputées à la marge d'un client. NOVACAB Process consulte ces données en lecture seule grâce à une policy réservée aux responsables autorisés. L'ancien référentiel `process_client_time_entries` est conservé sans suppression ni nouvelle écriture pendant la période de transition. La maquette ne fabrique pas de faux liens relationnels.

## Objectif hebdomadaire
La base de suivi est de 7 heures par jour du lundi au vendredi. Les absences peuvent être saisies sur une période (les jours ouvrés sont créés automatiquement) et réduisent l'objectif des journées concernées ; le samedi et le dimanche restent visibles et les temps saisis ces jours-là sont inclus dans le cumul hebdomadaire sans augmenter l'objectif de 35 heures.
