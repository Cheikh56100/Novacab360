# NOVACAB Temps — première intégration

## Fonctionnel livré
- Application indépendante `apps/novacab-temps`, servie sous `/temps/`.
- Authentification partagée avec NOVACAB 360 : la session Supabase du portail est réutilisée.
- Tableau de bord personnel hebdomadaire.
- Objectif de référence de 35 h par semaine, réparti par défaut sur 5 jours de 7 h.
- Suivi quotidien de l'avancement et signalement des journées / semaines incomplètes.
- Les temps saisis le samedi ou le dimanche sont comptabilisés dans le total hebdomadaire, sans augmenter l'objectif de 35 h.
- Saisie manuelle et chronomètre.
- Affectation libre à un client, un dossier et une mission (libellés texte dans cette première version).
- Distinction facturable / non facturable.
- Déclaration d'absences par période : congés payés, RTT, maladie, absence exceptionnelle, jour férié, récupération, autre. Les jours ouvrés de la période sont créés automatiquement.
- Réduction de l'objectif quotidien en fonction des absences déclarées.
- Validation personnelle de la semaine, sans approbation d'un chef de mission ou responsable.
- Une nouvelle saisie ou modification d'absence rouvre la semaine automatiquement.
- Répartition hebdomadaire par client/dossier et par temps facturable / non facturable.

## Règles de calcul
- Base par défaut : 7 h par jour du lundi au vendredi.
- Objectif hebdomadaire : 35 h.
- Une absence déclarée réduit l'objectif de la journée concernée, dans la limite de 7 h.
- Les jours non ouvrés restent visibles ; le temps réellement saisi le week-end est inclus dans le cumul.
- Un dépassement de l'objectif est accepté et affiché « au-delà de l'objectif ». L'application ne le qualifie pas automatiquement d'heures supplémentaires au sens légal.
- La validation est personnelle : elle atteste la saisie du collaborateur même si la semaine reste incomplète. Le statut incomplet reste visible.

## Sécurité et Supabase
Migration appliquée sur le projet central NOVACAB :
`20261216235847_novacab_temps_time_tracking`

Tables :
- `public.novacab_time_entries`
- `public.novacab_time_absences`
- `public.novacab_time_week_validations`

RLS activé sur les trois tables. Les quatre opérations (SELECT, INSERT, UPDATE, DELETE) sont limitées au propriétaire authentifié, à un profil actif du même cabinet et à l'accès effectif au logiciel `novacab-temps`.

Le logiciel est enregistré dans le catalogue sous la famille `organisation`, avec le chemin `/temps/`. **Aucune licence cabinet ni individuelle n'a été attribuée automatiquement.** Le Super Admin peut accéder au logiciel ; pour les autres collaborateurs, l'accès doit être accordé par le mécanisme habituel des licences/habilitations.

## Commandes
- `npm run dev:temps`
- `npm run build:temps`
- `npm run test:temps`
- `npm run build:unified` inclut désormais `/temps/`.
- `npm run test:all` inclut les tests NOVACAB Temps.

## Limites de cette première livraison
- Les champs client / dossier / mission sont des libellés libres ; les sélecteurs connectés aux référentiels réels du cabinet restent à raccorder après vérification des structures métier.
- Le rapport livré est hebdomadaire et personnel. Les vues de pilotage multi-collaborateurs ne sont pas ouvertes par RLS dans cette première version.
- Le build Vite n'a pas été exécuté dans cet environnement car les dépendances `node_modules` ne sont pas présentes dans la copie de travail. Les tests Node autonomes ont été exécutés.

## Raccordements métier — évolution 0.8.69
- La sélection du client lit `public.clients` et est filtrée sur le `portefeuille_id` du collaborateur. Les dossiers archivés ou placés en corbeille sont masqués.
- La sélection mission/tâche lit `public.novacab_mission_tasks`, filtrée par portefeuille, client et `archived_at IS NULL`.
- Les références persistées sont `client_id` et `mission_task_id`, accompagnées de libellés figés pour conserver la lisibilité historique des temps.
- La catégorie « Hors clients NOVACAB » propose : administration, réunion interne, formation, prospection, organisation, communication, développement interne et autre.
- Une activité hors clients est forcée non facturable dans l'interface et dans le trigger PostgreSQL.
- Les contrôles PostgreSQL refusent un client hors portefeuille ou une mission/tâche qui ne correspond pas au client sélectionné.
- Les suppressions de clients ou tâches référencés sont protégées par des clés étrangères restrictives.
