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

## Phase 1 — tableau de bord et navigation (v0.8.29)

- Refonte de la page autour de trois onglets seulement : **Vue d'ensemble**, **Dossiers**, **Imports**.
- Vue d'ensemble avec indicateurs issus des données effectivement accessibles : dossiers importés, avis recensés, actions urgentes (urgence source ≥ 7), avis explicitement signalés impayés, dossiers non rapprochés, montants de créances et AMR importés.
- Les indicateurs pertinents sont cliquables et appliquent le filtre correspondant dans l'onglet Dossiers.
- Le tableau, les filtres détaillés, la fiche dossier et les échéances restent dans l'onglet Dossiers.
- L'onglet Imports présente les métadonnées du dernier import chargé. La liste multi-imports et la comparaison restent réservées à la phase 3 ; aucun historique n'est simulé dans cette phase.
- Les montants de créances et AMR sont présentés comme montants importés, sans les qualifier automatiquement de dettes exigibles.
- Le style s'appuie sur les tokens `--nc-brand-*` et les surfaces du design system NOVACAB ; aucune nouvelle palette n'est introduite.
- Aucun changement Supabase, aucune migration et aucune écriture de données n'ont été effectués.

### Vérifications phase 1

- Tests ciblés Suivi Avis : 15 réussis.
- Tests CORE : 82 réussis.
- Analyse syntaxique JSX via TypeScript `transpileModule` : 0 diagnostic.
- Suite complète Process tentée : 656 réussis, 1 ignoré, 24 échecs liés à des dépendances de workspaces non installées (`@novacab/clients` introuvable dans l'environnement). Ce résultat ne vaut pas validation complète de Process.
- Build Vite non exécuté : dépendances applicatives non installées dans cet environnement.


### Phase 2 — fiche dossier enrichie (v0.8.30)

- La fiche dossier présente les éléments d'identité transmis par la source : nom, SIREN, code dossier, collaborateur, e-mail et comptes fiscaux consultés.
- Les avis détaillent désormais la commune, le NIC, la référence, le rôle, l'acompte, le prélèvement, le statut et le libellé de paiement, le montant de l'année précédente, la variation, les anomalies CFE et la disponibilité PDF lorsque ces champs sont présents.
- Les créances affichent montant dû, solde, nature, commune et échéance ; les AMR et actions conservent leurs détails source.
- Les locaux fonciers transmis (`locauxVl`) sont consultables dans la fiche.
- La fiche indique la campagne, la date de génération du fichier et la date d'enregistrement du dossier lorsqu'elle est disponible.
- Les champs absents restent explicitement indiqués comme non fournis ; aucune donnée n'est reconstituée.
- Aucun changement de schéma, migration ou appel d'écriture Supabase. L'historique comparatif entre imports reste en phase 3.

#### Vérifications phase 2

- Tests du package `@novacab/tax-notices` : 8 réussis.
- `node --check` sur le package : réussi.
- Transpilation syntaxique JSX TypeScript de `SuiviAvisPage.jsx` : 0 diagnostic.
- Build Vite et tests complets Process non exécutés (dépendances de workspace non installées dans l'environnement).


### Phase 3 — historique et comparaison (v0.8.31)

- L’onglet Imports présente les 100 derniers imports accessibles par les policies RLS du portefeuille, avec métadonnées et possibilité de recharger un instantané antérieur.
- Comparaison à la demande de deux imports, en lecture seule, via les enregistrements existants.
- Les dossiers sont rapprochés par SIREN ; les avis sont comparés à partir de la taxe, de l’année et des identifiants source disponibles (référence, numéro d’avis, commune, NIC, rôle).
- Résultats : nouveaux/dossiers absents du nouvel export, nouveaux avis, avis absents du nouvel export, modifications de montants/statuts/libellés/variations/anomalies et avis inchangés.
- Un avis absent du nouvel export n’est pas réputé supprimé ni payé ; aucune dette n’est réputée éteinte. Les champs non fournis ne sont pas transformés en zéro dans l’affichage comparatif.
- Aucune migration, nouvelle table, RPC ou écriture Supabase. Les tables existantes et leurs règles RLS restent inchangées.

#### Vérifications phase 3

- Tests ciblés `@novacab/tax-notices` : 10 réussis, 0 échec.
- `node --check` module métier : réussi.
- Transpilation JSX TypeScript : 0 diagnostic.
- Build Vite complet non exécuté dans cet environnement.

### Phase 4 — répertoire avancé et export Excel (v0.8.32)

- Le répertoire conserve la recherche par dossier/SIREN et les filtres par situation, année et taxe.
- Ajoute un export Excel des seuls résultats visibles au moment du clic : les filtres actifs déterminent donc le périmètre exporté.
- Le classeur comprend six feuilles : synthèse, dossiers, avis fiscaux, créances et AMR, actions et locaux fonciers.
- Les données sont reprises des instantanés existants. Les champs non transmis restent vides ; les montants importés ne sont pas qualifiés automatiquement de dettes exigibles.
- Réutilise le générateur XLSX déjà présent dans NOVACAB Process ; aucune dépendance ajoutée.
- Aucun changement Supabase, migration, nouvelle table ou modification RLS.

#### Vérifications phase 4

- Tests ciblés du générateur d'export : 2 réussis.
- Tests du package `@novacab/tax-notices` : 10 réussis.
- Vérification syntaxique du module d'export : réussie.
- Build Vite et transpilation JSX non exécutés dans cet environnement (dépendances applicatives non installées).
