# Novacab Process 0.6.56 — Rapports complets par collaborateur et cabinet

## Évolutions
- Rapport cabinet et rapport individuel enrichis à partir du référentiel Novacab et des tables métier accessibles par la session Supabase.
- Ratios de couverture calculés sur les dossiers actifs, un dossier comptant une seule fois par procédure, indépendamment du nombre de banques EBICS.
- Raccordement des analyses LCB-FT (dossiers, questionnaires, diligences), lettres de mission, maintien de mission, missions opérationnelles, reprises et fins de mission.
- Répartition des statuts et des niveaux de risque, détail bancaire EBICS, liste nominative des dossiers, exclusions, anomalies et plan d'action.
- Export CSV enrichi avec synthèse, collaborateurs, modules, banques, dossiers et procédures.
- Les rapports programmés enregistrent également une photographie de la synthèse détaillée disponible au moment de la génération.

## Sécurité et périmètre
- Lecture uniquement via la session Supabase courante et les politiques RLS existantes.
- Aucun accès service_role, aucune modification des tables Novacab `clients`, `team` ou `portefeuilles`.
- Aucune migration Supabase ajoutée ou requise pour cette évolution.
- Les déclarations confidentielles et opérations sensibles LCB-FT ne sont pas extraites dans les rapports.
- Les modules non lisibles ou indisponibles sont signalés explicitement dans le rapport au lieu d'être présentés comme des résultats à zéro.

## Règles de lecture
- Les ratios de couverture sont une photographie à la date d'édition sur les dossiers actifs du périmètre.
- La période sélectionnée filtre les procédures génériques selon leur date de création.
- Les volumes de missions opérationnelles, reprises et fins de mission sont des volumes d'activité, pas des taux de couverture.
- Les banques EBICS sont détaillées séparément ; elles ne gonflent jamais le dénominateur dossier.

## Vérifications
- 225 tests Node réussis.
- Syntaxe JSX/JavaScript contrôlée par TypeScript transpileModule.
- Le build Vite n'a pas pu être exécuté dans cet environnement : le binaire `vite` n'est pas présent dans les dépendances installées.
- Aucun test connecté à la base Supabase de production n'a été exécuté.
