# Audit fonctionnel comparatif — Novacab Normal / historique / Process

Date de l'audit : 23 novembre 2026  
Périmètre : archives ZIP fournies dans cette conversation.  
Objectif : enrichir Novacab Normal sans le transformer en application d'administration.

## 1. Architecture cible confirmée

- **Novacab Normal** : outil quotidien des comptables et source opérationnelle des données de production.
- **Novacab Process** : administration, direction, organisation et supervision du cabinet.
- **Supabase unique** : référentiel commun pour les clients, collaborateurs, identifiants, affectations et données partagées.
- **Novacab historique** : application temporaire à remplacer après migration et validation.

Les droits comptables et administratifs sont hors chantier : ils ont déjà été configurés par le cabinet. Les politiques RLS existantes doivent être préservées, et aucune migration de droits ne doit être rejouée sans demande explicite.

## 2. Écarts confirmés dans les sources

| Domaine | Novacab Normal (archive reçue) | Novacab historique | Novacab Process | Décision |
|---|---|---|---|---|
| EBICS | Page `Suivi EBICS` en consultation seule, alimentée par `clients.data.administration.tools.ebicsBanks` | Export Excel de présence EBICS (`src/utils/ebicsExport.js`) et données multi-banques dans les fiches | Procédure EBICS opérationnelle, couverture, suivi multi-banques et synchronisation Novacab | Ajouter une gestion opérationnelle adaptée à la production dans Normal ; conserver les secrets dans le mécanisme sécurisé existant, jamais dans une copie de données |
| AGE / AGO | Page `AgoOverviewPage` en lecture seule sur `pilotage_ago_records` | Gestion AGE/AGO dans `AgeAgoView.jsx`, `AgeAgoEditor.jsx` et `services/ageAgo.js` | Page AGE/AGO complète, règles, métriques, imports/exports et persistance `pilotage_ago_records` | Porter une gestion de production complète dans Normal et conserver une source de données unique |
| Reprises de dossiers | Aucun module dédié identifié dans le menu ou les pages | `ReprisesView.jsx` et `RepriseTab.jsx`, avec checklist de pièces, confrère cédant, statut de transfert et historique dans les données client | Tables `pilotage_dossier_reprises` et `pilotage_dossier_reprise_events` | Ajouter un espace Reprises dans Normal, avec checklist, étapes, responsable, dates et historique |
| Fin de mission / résiliation | Aucun espace dédié identifié | `ResiliationsView.jsx` et `ResiliationTab.jsx`, avec motif, initiateur, pièces restituées, historique et statuts du dossier | `FinMissionPage.jsx`, tables `pilotage_fins_mission` et `pilotage_fin_mission_events`, export de formalisation et archivage logique | Ajouter un espace Fin de mission dans Normal, avec clôture opérationnelle et traçabilité |
| Révision comptable | Module présent | `RevisionView.jsx` et `RevisionTab.jsx` | Suivi administratif et procédures connexes | Conserver et vérifier les champs communs |
| Bilans / liasses | Module présent | Modules bilans et suivi de dépôt | Suivi des bilans, planning prévisionnel, dépôts et sorties | Conserver le module Normal ; synchroniser les statuts nécessaires à Process |
| TVA / fiscalité | Module présent | Moteur TVA, catégories, automatismes et échéances | Suivi administratif des obligations et synchronisations | Vérifier les règles et champs, sans recopier les fonctionnalités d'administration |
| Social / juridique | Espaces de missions présents | Modules sociaux et juridiques plus étendus | Pilotage administratif et lettres de mission | Compléter uniquement les fonctions de production manquantes |
| Documents / pièces | Module présent | Demandes de pièces, checklists, documents et accès | Dossier documentaire et suivi administratif | Harmoniser les références documentaires, sans dupliquer les fichiers |
| Temps / activité | Module présent | Activité et planning | Pilotage des collaborateurs et charge | Conserver la saisie dans Normal ; exposer les agrégats utiles à Process |

## 3. Constat détaillé sur les pages déjà présentes dans Normal

### EBICS

La fonction `EbicsOverviewPage` de `src/main.jsx` :
- lit les banques depuis `raw_data.administration.tools.ebicsBanks` ;
- calcule les états (à démarrer, en cours, validée, bloquée, inactive, supprimée) ;
- affiche le dossier, la banque, l'étape, le nombre de comptes et la date d'ajout ;
- précise explicitement que la vue est en consultation uniquement.

Il manque donc la gestion du cycle opérationnel dans Normal. La passerelle ne doit toutefois pas devenir un coffre à secrets : les certificats, identifiants et mots de passe doivent rester dans le stockage sécurisé et les fonctions existantes prévues à cet effet.

### AGE / AGO

La fonction `AgoOverviewPage` de `src/main.jsx` lit `pilotage_ago_records` et affiche un tableau de suivi, mais ne propose pas de création, modification, validation, import ni export. Le message d'interface indique que la gestion et la validation restent dans Process.

L'ancien projet possède une vraie interface de gestion AGE/AGO et Process fournit une version plus récente avec règles, métriques, import historique et exports. La cible est une interface de production dans Normal, avec la même table métier partagée.

### Reprises

L'ancien projet comporte :
- un marqueur de reprise active ;
- le confrère cédant et la date de reprise ;
- une checklist de pièces ;
- des étapes de transfert et de finalisation ;
- un historique d'événements ;
- des changements de statut du dossier.

Process a déjà des tables dédiées aux reprises et à leurs événements. Il faut choisir une seule structure cible et prévoir une migration idempotente depuis les champs historiques `clients.data.reprise`, sans écraser les données existantes.

### Fin de mission

L'ancien projet suit les résiliations, le motif, l'initiateur, les pièces restituées et l'historique. Process possède un écran de fin de mission plus complet : formalisation, travaux en cours, honoraires, restitution des documents et accès, volet conformité, événements, export de clôture et archivage logique.

La nouvelle interface de Normal doit être orientée exécution comptable : travaux restant à faire, lettrage/justification des comptes, déclarations et bilans à terminer, restitution des pièces, transfert des archives et validation de sortie. Les champs administratifs et la décision contractuelle peuvent rester visibles dans Process.

## 4. Plan de réalisation recommandé

### Phase 1 — Référentiel partagé et transition
1. Confirmer que les deux applications pointent vers le même projet Supabase (URL/projet, sans exposer la clé).
2. Cartographier les colonnes et clés des tables `clients`, `team` et tables métier.
3. Inventorier les champs historiques écrits par l'ancien logiciel.
4. Définir la source d'écriture de chaque donnée et les événements à synchroniser.
5. Préparer une sauvegarde et un rapport de rapprochement avant toute bascule.

### Phase 2 — Fonctions manquantes de production
1. EBICS : vue opérationnelle par dossier et par banque, état de connexion, couverture, comptes, historique des étapes et erreurs ; secrets uniquement via le coffre sécurisé existant.
2. AGE/AGO : création et suivi par exercice, dates, statut, pièces, validation, dépôt, historique et exports.
3. Reprises : dossier entrant, confrère cédant, date d'effet, pièces attendues/reçues/contrôlées, responsable, points bloquants, validation et journal.
4. Fin de mission : motif, date d'effet, travaux en cours, obligations à terminer, honoraires à régulariser (lecture ou lien vers Process), restitution, transfert, archivage et journal.
5. Reprendre les historiques de résiliation de l'ancien projet sans les confondre avec les nouvelles clôtures.

### Phase 3 — Synchronisation avec Process
- Normal écrit les données de production.
- Process lit les informations nécessaires à l'administration et au pilotage.
- Les informations purement administratives restent gérées dans Process.
- Les données communes ont un identifiant stable et un seul propriétaire d'écriture par champ.
- Historiser les changements importants et rendre les opérations de migration rejouables sans doublons.

### Phase 4 — Retrait de l'ancien logiciel
- Import contrôlé et rapprochement des données.
- Tests de non-régression sur les clients, exercices, banques, AGE/AGO, reprises, fins de mission et historiques.
- Période de fonctionnement parallèle en lecture seule pour l'ancien logiciel.
- Bascule définitive seulement après validation du cabinet et sauvegarde restaurable.

## 5. Garde-fous techniques

- Ne pas appliquer en bloc les migrations SQL de Process : certaines tables et fonctions peuvent déjà exister dans le Supabase du cabinet.
- Ne pas dupliquer `clients`, `team`, les fichiers ou les historiques.
- Ne pas remplacer les identifiants clients existants.
- Ne pas stocker les secrets EBICS dans `clients.data` ni les recopier dans une table non chiffrée.
- Préserver les règles RLS déjà validées par le cabinet.
- Prévoir des contraintes d'unicité, des journaux d'événements et des migrations idempotentes.
- Toute migration de données doit d'abord être exécutée en mode diagnostic/aperçu, puis validée.

## 6. État de cette livraison

Cette livraison est un audit et un cadrage technique fondés sur les trois archives. Elle ne prétend pas avoir déjà activé les nouveaux écrans EBICS, AGE/AGO, Reprises ou Fin de mission, ni modifié le Supabase de production.

Le socle de l'étape précédente est conservé. Les tests Node natifs du projet ont été exécutés : **31 réussis, 0 échec**. Le build Vite et les connexions à Supabase réel restent à valider dans l'environnement du cabinet.
