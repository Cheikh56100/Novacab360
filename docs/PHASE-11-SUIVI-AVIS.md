# NOVACAB 360 — Phase 11 : intégration native de Suivi Avis

Version initiale : **0.8.14**.

Version courante : **0.8.16**.

## Décision

Suivi Avis devient un module métier accessible depuis NOVACAB Process. Aucun service API externe n'est requis pour consulter et exploiter un export. L'extension navigateur Suivi Avis existante reste le collecteur de données sur l'espace professionnel des impôts ; elle conserve son fonctionnement et son stockage local. Son export JSON `suivi-avis/1` est importé manuellement dans le module natif.

## Livraison de cette tranche

- Ajout du module Suivi Avis dans la navigation Process.
- Import local de fichiers JSON `suivi-avis/1` exportés par l'extension existante.
- Contrôle du format, du SIREN, des doublons et des montants.
- Rapprochement des dossiers NOVACAB exclusivement par SIREN.
- Vue synthétique : dossiers, avis, impayés, actions urgentes, créances et AMR.
- Recherche, filtres et affichage des échéances importées.
- Aucun appel réseau, aucune écriture Supabase et aucune persistance navigateur dans cette première tranche. Les données importées restent en mémoire de la page et disparaissent à sa fermeture ou à la réinitialisation.

## Sécurité et limites

- Le module ne récupère pas les identifiants impots.gouv et ne contourne aucune authentification.
- Les avis fiscaux ne sont pas transmis à un serveur par cette fonction d'import.
- Le rapprochement automatique ne repose que sur un SIREN exact à neuf chiffres ; les dossiers non rapprochés sont signalés.
- La persistance partagée, les droits par portefeuille, les notifications et les validations métier nécessiteront une tranche distincte avec modèle Supabase et RLS vérifiés avant toute migration.
- L'extension Suivi Avis reste soumise à sa notice et à sa licence EUPL 1.2.

## Tests

- CORE : 71 tests réussis.
- Process : 766 tests réussis, 1 ignoré.
- Compta : 320 tests réussis.
- Total : 1 157 tests réussis, 1 ignoré, 0 échec.
- Vérification syntaxique Node.js et validation JSON des manifests réussies.
- Builds Vite Process/Compta non exécutés dans cet environnement (dépendances applicatives npm non installées).

Le package `@novacab/tax-notices` couvre le parsing, les formats non pris en charge, les SIREN invalides/dupliqués, les indicateurs et le rapprochement par SIREN.


## Tranche 2 — persistance partagée (v0.8.15)

La première tranche 0.8.14 était volontairement temporaire et locale à la page. La v0.8.15 ajoute la persistance Supabase :

- `novacab_tax_notice_imports` conserve les métadonnées et l’historique des imports ;
- `novacab_tax_notice_records` conserve chaque dossier fiscal et son rattachement Novacab ;
- `pilotage_import_tax_notices(jsonb,text)` vérifie la session, le portefeuille, le format, la taille, les SIREN et le périmètre de chaque dossier ;
- une empreinte SHA-256 rend l’import idempotent ;
- les lignes détaillées restent protégées par RLS et le helper `pilotage_can_access_client_data` ;
- les dossiers non rapprochés ou ambigus ne sont conservés que pour les profils disposant du périmètre complet ;
- aucune API fiscale tierce n’est utilisée. Supabase reste la base interne NOVACAB.

La migration doit être appliquée au projet Supabase avant de déployer le front-end 0.8.15.

## Tranche 3 — exploitation quotidienne (v0.8.16 candidate)

- La page restaure et importe les données depuis Supabase via la RPC sécurisée.
- La liste permet d'ouvrir la fiche d'un dossier et de consulter avis, créances, AMR et actions.
- Les filtres combinables couvrent la recherche, l'année, la nature de taxe (CFE/TF), les impayés, les actions urgentes et les dossiers non rapprochés.
- Une alerte temps réel signale les nouveaux imports. Seule la table d'en-tête `novacab_tax_notice_imports` est publiée ; les données fiscales détaillées ne sont pas diffusées par Realtime.
- Les droits de consultation restent ceux des policies RLS de `novacab_tax_notice_records` ; les écritures restent exclusivement via `pilotage_import_tax_notices`.
- La validation réelle avec plusieurs comptes utilisateurs de profils différents reste une recette à exécuter avec des comptes de test autorisés ; les tests automatisés statiques ne remplacent pas cette recette.
