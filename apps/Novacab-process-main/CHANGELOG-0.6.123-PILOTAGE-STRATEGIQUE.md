# Novacab Process 0.6.123 — première brique du pilotage stratégique

## Périmètre livré
- Ajout d'une entrée « Pilotage stratégique » dans la navigation de Novacab Process.
- Première vue consolidée calculée à partir du référentiel clients déjà synchronisé depuis Novacab.
- Indicateurs de dossiers actifs, inactifs/transférés, archivés et créations de l'année lorsque la date de création est disponible.
- Recherche par dénomination, SIREN et SIRET.
- Signalement explicite des données stratégiques encore absentes (priorité, groupe économique, liens entre sociétés, événements de départ/reprise), sans fabriquer de valeurs ni considérer une donnée manquante comme conforme.
- Aucun nouveau dossier client n'est créé et aucune migration Supabase n'est requise pour cette première brique.

## Limites assumées
Cette livraison est une première étape. Elle ne crée pas encore de champs de qualification stratégique ni de consolidation financière par groupe. Ces éléments nécessitent un modèle de données et des écrans de saisie à valider dans une prochaine étape. Les indicateurs calculés ne portent que sur les dossiers visibles selon les droits du membre connecté.

## Vérification
- Suite de tests Node : 389 tests, 388 réussis, 1 ignoré, 0 échec.
- Compilation Vite non exécutée : les dépendances npm ne sont pas installées dans l'environnement de préparation.
