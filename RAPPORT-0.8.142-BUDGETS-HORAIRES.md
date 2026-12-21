# NOVACAB 360 — Version 0.8.142

## Budgets horaires et alertes de consommation

- Ajout d'un référentiel horaire distinct des budgets financiers : `process_time_budgets`.
- Saisie d'un budget annuel en heures par dossier et par mission.
- Consommation calculée à partir des seules saisies client issues de `novacab_time_entries` appartenant à une semaine personnellement validée.
- Les activités internes et les semaines non validées sont exclues de la consommation client.
- Alerte visuelle à partir de 80 % du budget ; état « Dépassement » à partir de 100 %.
- Affichage du budget, du consommé et du restant (qui devient négatif en cas de dépassement).
- Budgets rattachés au portefeuille, au dossier, à l'exercice et, le cas échéant, à la mission.
- Les budgets sont modifiables uniquement par les profils responsables autorisés par `process_is_admin`. Les utilisateurs qui ont accès au dossier peuvent consulter les budgets.
- Contrôle SQL de cohérence : la mission doit appartenir au même dossier et au même portefeuille.
- Aucun budget horaire n'est prérempli ou estimé ; les données existantes sont conservées.

## Migration Supabase

- Migration `20270211100000_process_time_budgets.sql` appliquée au projet `ybewryneaksqhtlagvxk`.
- Table créée, RLS activée, quatre politiques installées.
- Vérification SQL : droits SELECT/INSERT présents pour `authenticated`, RLS active, fonction de trigger non exposée en RPC.
- 0 budget horaire préexistant : aucune donnée métier n'a été modifiée.

## Vérifications

- `npm run test:process` : 782 réussis, 0 échec, 1 ignoré.
- Transpilation TypeScript/JSX du panneau : réussie.
- Vérification SQL de la table, RLS, politiques et privilèges : réussie.
- Build Vite non exécuté : `vite` n'est pas installé dans cet environnement (`vite: not found`).

## À faire lors de la recette

- Renseigner les budgets horaires annuels des dossiers et des missions concernés.
- Vérifier avec un compte responsable la création/modification des budgets et avec un compte collaborateur la lecture seule.
- Contrôler les alertes sur un dossier réel à 80 % puis en dépassement.
