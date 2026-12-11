# Novacab Normal 0.5.0 — Restructuration (étapes 1 à 3 réalisées, 4 à 7 cadrées)

Base : archive « Novacab Normal – Passerelles métiers – Étape 3 » + Novacab Process 0.6.195.
Aucune connexion à un Supabase réel n'a été faite. Aucune table n'est supprimée ni modifiée, hors la migration additive décrite en §2.

## 1. Étape 1 — Menu et rubriques retirées (fait)

Menu de Novacab Normal :

- Espace : Mon espace, Mon portefeuille clients
- Production comptable : Planning & Échéances, Révision comptable, TVA & Fiscalité, Social, Juridique, Temps & Activité, Suivi des dossiers et alertes
- Passerelles métiers (sept, composants Process inchangés) : Outils administratifs, Suivi documents clients, Création de clients, Suivi des dépôts de bilans, Reprises de dossiers, Fin de missions, AGE / AGO

Retirés : Suivi de production, Bilans & Liasses fiscales, Documents & Pièces comptables.
La rubrique « Administration » n'existait déjà plus dans le menu de cette archive ; ses fonctions passent par « Outils administratifs ».

Interface supprimée, données conservées. Les tables `production_periods`, `annual_closings` et `mission_documents` ne sont pas touchées.
Les anciens liens internes sont redirigés (`LEGACY_ROUTES` dans `main.jsx`) : production → Planning, bilans → Suivi des dépôts de bilans, documents → Suivi documents clients, alertes → Suivi des dossiers et alertes. Les raccourcis de la fiche client ont été mis à jour.

## 2. Étape 2 — Révision comptable refondue (faite)

Dossier `src/revision/` + migration `supabase/migrations/20261126_novacab_revision_comptable_v2.sql`.

**Indépendance.** La création d'une révision se fait à partir d'un client du portefeuille. Les dates de l'exercice sont proposées d'après la date de clôture du dossier et restent modifiables. Plus aucune lecture de `annual_closings`. Les révisions existantes (créées depuis des exercices Bilans) restent valides : elles portaient déjà leurs propres dates.

**Outil de travail :**

- Cycles et contrôles : 12 cycles, statut, comptes, solde, justification, conclusion. « Contrôlé par … le … » est tracé à la clôture d'un cycle.
- Anomalies et corrections : constat, gravité, écart en euros, responsable, échéance, puis cycle de vie ouverte → correction en cours → corrigée → validée (ou non retenue avec motif). Le renvoi en correction est possible.
- Validation : liste de contrôle (cycles terminés, anomalies soldées, conclusion rédigée, droit de validation). La validation finale est verrouillée tant qu'un point manque.
- Journal : chaque action est écrite dans `accounting_review_events` (table existante, append-only).
- Liste : indicateurs cliquables (en cours, à valider, anomalies ouvertes, en retard, terminées), filtre « mes dossiers », échéance.
- Les textes d'anomalies déjà saisis dans les cycles sont **conservés** et proposés à la conversion en anomalie suivie, un par un (action volontaire).
- Protection contre les écritures concurrentes sur le dossier (comparaison de `updated_at`).

**Règle de validation (à confirmer par le cabinet).** Le relecteur désigné valide. S'il n'y en a pas, toute personne autre que le responsable peut valider. Les profils admin, expert, associé, direction et directeur peuvent toujours valider. C'est une règle d'usage dans l'interface : l'accès aux données reste régi par les politiques RLS existantes, que je n'ai pas modifiées.

**Migration.** Additive et rejouable : trois colonnes ajoutées à `accounting_reviews` (`date_echeance`, `validated_at`, `validated_by`) et une table `accounting_review_findings` avec ses politiques RLS calquées sur celles des événements de révision. À exécuter après sauvegarde, d'abord en préproduction. Sans elle, la page fonctionne pour les cycles et signale que le suivi des anomalies est indisponible.

## 3. Étape 3 — Fusion Dossiers à suivre et Alertes (faite)

Dossier `src/suivi/`. Une seule entrée de menu, trois vues, **un seul chargement de données** (avant : deux pages relisaient chacune missions, documents, bilans…).

- **À traiter** : file unique, dédoublonnée, triée par niveau puis échéance. Elle regroupe les alertes calculées, les points à suivre, les propositions automatiques et les anomalies de révision. Règles de fusion : plusieurs alertes d'une même mission forment un seul élément ; une alerte et un point ou une proposition sur le même sujet (bilan, pièces) forment un seul élément avec leurs origines affichées. Le bouton « Ouvrir » renvoie vers le dossier (vue Dossiers sensibles) ou vers le module concerné.
- **Dossiers sensibles** : l'ancienne page « Dossiers à suivre », conservée en entier (risque, honoraires, pièces, plans de régularisation, LCB-FT, profil).
- **Alertes détaillées** : l'ancienne page « Alertes & Anomalies », conservée en entier (déclaration, prise en charge et résolution d'anomalies).

Correction au passage : les cartes de synthèse de « Dossiers à suivre » utilisaient une classe CSS inexistante et s'empilaient ; elles sont maintenant en grille.

### Décision à valider : alertes issues des rubriques retirées

Les alertes « pièce manquante », « bilan en retard » et « production en retard » lisaient `mission_documents`, `annual_closings` et `production_periods`. Sans écran pour les mettre à jour, elles seraient restées figées. Elles sont donc **exclues du calcul** (`RETIRED_SOURCES` dans `src/suivi/suiviData.js`) ; les tables restent lisibles et intactes. Conséquence : le score de risque d'un dossier ne tient plus compte des pièces et bilans issus de ces tables. Pour revenir en arrière, vider ce tableau. Pour rebrancher proprement : bilans sur `pilotage_depots_bilans(_exercices)`, pièces sur `documentary_checklist_items`. Je ne l'ai pas fait sans votre accord, car cela change les règles de risque.

## 4. Étape 4 — Vérification des passerelles (partielle)

Fait : build Vite réussi (1 680 modules), `npm test` 42 tests verts (31 existants + 7 révision + 4 file « À traiter »), aucun import cassé, test navigateur des écrans révision et suivi avec un Supabase simulé.

Non fait : ouverture réelle des sept passerelles avec un compte du cabinet, existence des tables et RPC dans la base partagée (voir `MIGRATIONS-PASSERELLES-A-VERIFIER.md`), politiques RLS selon les profils.

## 5. Étape 5 — Source de référence par donnée (cadrage, à valider)

Établi par lecture du code ; à confirmer sur la base réelle.

| Donnée | Qui écrit | Qui lit | Remarque |
|---|---|---|---|
| `clients` (fiche, affectations, exercices) | Normal (fiche) et Process (Création de clients, via RPC) | Les deux | Source unique. Un champ = un seul écrivain à convenir. |
| `team` | Process (administration) | Les deux | Normal en lecture seule. |
| Tâches, planning (`tasks`) | Normal | Normal seul aujourd'hui | **Process ne le lit pas.** |
| TVA (`tax_declarations`) | Normal | Normal seul | idem |
| Missions sociales / juridiques (`other_missions`), temps (`mission_time_entries`) | Normal | Normal seul | idem |
| Révision (`accounting_reviews`, `_events`, `_findings`) | Normal | Normal seul | idem |
| Points à suivre (`dossier_flags`, `fee_invoices`, `dossier_client_profile`) | Normal | Normal seul | Honoraires : `pilotage_invoices` existe côté Process, **risque de double source** à trancher. |
| Dépôts de bilans, EBICS, reprises, fins de mission, AGE/AGO, lettres de mission, documents clients, ouverture de clients | Passerelles (composants Process) | Process et Normal | Mêmes tables : déjà partagées. |
| Coffre d'accès clients | Normal (fonction dédiée) | Normal | Ne jamais recopier côté Process. |

Points d'attention : (a) honoraires `fee_invoices` (Normal) contre `pilotage_invoices` (Process) ; (b) bilans `annual_closings` (historique) contre `pilotage_depots_bilans` (référence) ; (c) pièces `mission_documents` (historique) contre `documentary_checklist_items` (référence).

## 6. Étape 6 — Synchronisation Normal → Process (non réalisée, plan)

Constat : Process ne référence aucune table de production de Normal. Proposition, sans rien copier :

1. Créer côté base des **vues en lecture seule** (`security_invoker = true`, pour hériter des RLS) qui agrègent par client : avancement de la révision, anomalies ouvertes, déclarations TVA en retard, missions en retard, temps passé. Process les lit ; aucune duplication de données.
2. Décider du sort des trois doublons du §5 avant d'écrire ces vues.
3. Ajouter dans Process un bloc « Production » alimenté par ces vues (pilotage, pas saisie).
Cette étape demande l'accès au schéma réel (noms de colonnes, fonctions de droits) : elle ne peut pas être faite fiablement sur archive seule.

## 7. Étape 7 — Non-régression (checklist à exécuter en préproduction)

1. Sauvegarde Supabase, puis migration `20261126` en préproduction.
2. Connexion avec un compte comptable, un chef de mission, un expert : menu conforme à §1, aucun lien mort.
3. Révision : créer, saisir un cycle, relever puis corriger puis valider une anomalie, tenter de valider avec un point ouvert (doit être refusé), ouvrir une révision créée avant la migration.
4. Suivi des dossiers et alertes : comparer le nombre de points ouverts avec l'ancienne page ; déclarer et résoudre une anomalie ; ouvrir un dossier depuis « À traiter ».
5. Sept passerelles : ouverture, une lecture et une écriture réversible par module, visibles ensuite dans Process.
6. Contrôler que `annual_closings`, `production_periods` et `mission_documents` ont le même nombre de lignes avant et après.
7. Comparer les alertes avant/après pour valider la décision du §3.

## Fichiers

Ajoutés : `src/revision/`, `src/suivi/`, la migration `20261126`, ce document.
Modifiés : `main.jsx` (menu, routes, liens), `FollowPage.jsx` et `AlertsPage.jsx` (mode partagé et intégré), `followLogic.js` (`rankClients` renvoie aussi les propositions), version 0.5.0.
Supprimés : `DocumentsPage.jsx`, `ProductionPage`, `AnnualPage` et l'ancienne `ReviewPage` (code d'interface uniquement).
