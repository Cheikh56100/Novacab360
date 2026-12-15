# Novacab Compta 0.6.79 — Révision comptable et suivi des salaires

## Modifications

- Suppression de l’onglet « Révisions mensuelles » du module Social. Les onglets Vue d’ensemble, Gestionnaires sociaux et Checklist bilan social sont conservés.
- Conservation des paramètres et données historiques déjà présents dans les fiches clients ; aucune donnée n’est supprimée en base.
- La catégorie « Salaires » de la Révision comptable est grisée et non modifiable lorsque « Gestion sociale avec salariés » n’est pas activé dans Social pour le client.
- Pour ces clients, la catégorie Salaires est exclue du calcul de l’avancement : le dénominateur passe de 5 à 4 (par exemple 4/4).
- Lorsque le suivi social est activé, la catégorie Salaires redevient active et le calcul reste sur 5 catégories.
- Les autres catégories, contrôles, commentaires, journaux et règles de validation restent inchangés.

## Fichiers modifiés

- `src/SocialHubPage.jsx`
- `src/revision/RevisionPage.jsx`
- `src/revision/revisionLogic.js`
- `src/revision/revisionLogic.test.js`
- `src/revision/revision.css`
- `tests/social-legal-hubs.test.js`
- `package.json`
- `package-lock.json`

## Déploiement

1. Aucune migration Supabase n’est nécessaire.
2. Déployer l’archive Novacab Compta 0.6.79.
3. Dans Social, activer « Gestion sociale avec salariés » uniquement pour les clients ayant un suivi de paie.
4. Vérifier dans Révision comptable qu’un client sans suivi affiche la ligne Salaires grisée et une fraction sur 4, et qu’un client avec suivi affiche la ligne active et une fraction sur 5.

## Vérifications

- Tests automatisés : 210 réussis, 0 échec.
- Aucune suppression de données ou de tables Supabase.
- Le build de production et les tests en environnement Supabase réel restent à exécuter dans l’environnement de déploiement.
