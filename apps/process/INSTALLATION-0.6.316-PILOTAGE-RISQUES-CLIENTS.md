# Installation — Novacab Process 0.6.316

## 1. Déploiement applicatif

Remplacer le projet Process par le contenu du dossier `process/` de l'archive, puis installer les dépendances avec `npm ci` et générer le build avec `npm run build` dans l'environnement de déploiement habituel.

## 2. Migration Supabase obligatoire pour l'historique

Exécuter une seule fois, sur le projet Supabase utilisé par Novacab Process et Novacab Compta :

`supabase/migrations/20261201_pilotage_client_health_history.sql`

Cette migration crée l'historique des évaluations, applique les règles RLS, installe le trigger de capture et initialise un premier instantané pour les fiches déjà renseignées. Elle ne modifie pas les données sources des clients ni les notes existantes.

La migration est additive. Ne pas la copier dans un deuxième projet Supabase si Process et Compta partagent déjà le même backend.

## 3. Contrôles après déploiement

- Ouvrir Pilotage & Performance puis l'onglet « Risques clients ».
- Vérifier que les compteurs et les dossiers évalués s'affichent.
- Modifier puis enregistrer une évaluation de test sur un dossier de test ; vérifier qu'un nouvel instantané est créé dans `pilotage_client_health_history`.
- Vérifier que la tendance apparaît après au moins deux évaluations historisées.
- Créer une action depuis une alerte et vérifier que le dossier est prérempli.
- Vérifier avec deux utilisateurs de portefeuilles différents que chacun ne lit que l'historique de son portefeuille.

## 4. Limite de disponibilité du build

La suite automatisée Node est passée dans l'environnement de préparation. Le build Vite complet doit être exécuté dans l'environnement disposant des dépendances installées (`npm ci`), car `node_modules` n'était pas présent lors de la préparation de cette archive.
