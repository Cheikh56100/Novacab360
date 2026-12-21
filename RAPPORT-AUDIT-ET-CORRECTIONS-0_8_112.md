# NOVACAB — Audit et corrections 0.8.112

## Périmètre

Copie de travail indépendante issue de `NOVACAB-CHANTIER-CORRECTIONS-0_8_111`. La version locale principale et le projet Supabase distant n'ont pas été modifiés.

## NOVACAB Temps — sélection du portefeuille

- Le chargement du profil collaborateur utilisait `limit(1).maybeSingle()` : si un compte avait plusieurs adhésions `team`, le portefeuille retenu dépendait de la première ligne retournée.
- Le chargement demande désormais jusqu'à deux adhésions et passe par `resolveUniqueActiveMembership()`.
- Un seul portefeuille actif est accepté. Zéro portefeuille ou plusieurs portefeuilles actifs produisent un message explicite ; aucun choix arbitraire n'est effectué.
- Cette protection ne crée pas de sélecteur multi-cabinet. Le contexte de portefeuille actif doit être fourni par le portail avant d'ajouter cette fonctionnalité.
- Quatre tests couvrent le portefeuille unique, les adhésions inactives, le cas multi-portefeuilles et l'absence de portefeuille.

## NOVACAB Facturation — audit

### Contrôles existants confirmés dans le code

- La numérotation des devis et factures est attribuée par trigger SQL lors de l'émission, avec verrouillage de la ligne des paramètres par portefeuille (`FOR UPDATE`).
- L'unicité des numéros est définie par portefeuille.
- Les transitions de statut sont encadrées par `20261204_pilotage_billing_status_guard.sql` ; un document émis ne peut pas être remis en brouillon et les données commerciales émises sont protégées contre la modification.
- Les règlements affectés à une facture sont traités par RPC transactionnelle ; la facture est verrouillée (`FOR UPDATE`), le montant est contrôlé contre le solde restant et le statut est mis à jour.
- Le rapprochement bancaire est manuel, verrouille le mouvement et refuse un mouvement déjà rapproché. L'import utilise une clé de dédoublonnage unique par portefeuille.

### Faiblesse corrigée

Les politiques RLS limitaient les lignes au portefeuille de l'utilisateur, mais les clés étrangères des tables de prévisions, affectations de règlements, imports bancaires et rapprochements ne garantissaient pas à elles seules que les lignes parentes appartenaient au même portefeuille. Des écritures directes authentifiées pouvaient donc tenter de relier des enregistrements de portefeuilles différents.

Migration additive préparée :
`apps/Novacab-process-main/supabase/migrations/20261218160000_pilotage_collection_portfolio_integrity.sql`

Elle ajoute des triggers de cohérence pour :
- prévision ↔ facture (même client et portefeuille) ;
- affectation ↔ règlement et facture (même portefeuille, même client) ;
- mouvement bancaire ↔ import (même portefeuille) ;
- rapprochement ↔ mouvement, règlement et facture (même portefeuille).

Aucune donnée existante n'est supprimée ou modifiée par cette migration. Elle n'a pas été appliquée sur Supabase et n'a pas été exécutée contre un PostgreSQL de test dans cet environnement.

## Tests exécutés

- NOVACAB Temps : `node --test apps/novacab-temps/tests/*.test.js` — **20 réussis, 0 échec**.
- NOVACAB Process : `npm --prefix apps/Novacab-process-main test` — **760 réussis, 0 échec, 1 ignoré**.
- Portail et moteur de facturation partagé : `node --test packages/billing/tests/*.test.js apps/portal/tests/*.test.js` — **54 réussis, 0 échec**.
- Les tests Process ont été lancés depuis le bon répertoire applicatif via le script npm. Une exécution directe depuis la racine du monorepo n'est pas valide pour cette suite, certains tests utilisent des chemins relatifs à l'application.

## Limites de validation

- Les tests de migration sont des contrôles statiques du contenu SQL, pas une exécution réelle sur PostgreSQL.
- Compilation Vite et vérification navigateur desktop/mobile non réalisées : les dépendances locales Vite ne sont pas présentes dans cette copie de travail.
- Aucun changement n'a été appliqué à Supabase distant.

## Prochaine étape d'audit

Poursuivre la revue des politiques RLS et des migrations actives de Compta/Process, puis contrôler Suivi AGO et Suivi Avis. La migration Facturation devra être testée sur une base Supabase de recette avant toute application en production.

## Suivi AGO et Suivi Avis — audit complémentaire

### Contrôles confirmés

- Suivi AGO est bien séparé du portail et réutilise le moteur AGE/AGO existant. Ses politiques SQL exigent l'habilitation `suivi-ago` ainsi que le droit d'accès au dossier client pour les lectures et écritures.
- La clôture AGO reste protégée par un trigger : le collaborateur ne peut pas valider l'administration ; la transmission suppose le PV archivé et l'AGO tenue ; la validation administrative suppose la transmission préalable.
- Suivi Avis utilise un seul référentiel persistant (`novacab_tax_notice_imports` / `novacab_tax_notice_records`). La table transitoire `suivi_avis_imports` est supprimée par une migration ultérieure ; il n'y a donc pas deux sources actives concurrentes.
- Les RPC d'import, d'affectation/commentaire et de suppression vérifient l'habilitation `suivi-avis` avant d'appeler les fonctions historiques privées d'usage direct.
- Les politiques RLS et Storage vérifient l'habilitation, le portefeuille actif et le périmètre du dossier ; les PDF CFE restent dans un bucket privé.
- Les écritures des actions et commentaires sont réservées aux RPC, les droits directs de modification des tables étant révoqués.

### Limite d'architecture à traiter séparément

`loadNovacabReferenceData()` et `current_portefeuille_id()` utilisent actuellement la première adhésion active (`limit(1)` / ordre de création). Il n'existe pas dans ce flux de sélection explicite du cabinet actif. Cela ne contourne pas à lui seul les contrôles RLS par portefeuille, mais peut orienter un collaborateur multi-cabinets vers le mauvais contexte. La correction faite dans NOVACAB Temps évite désormais ce choix arbitraire dans cette application ; étendre un blocage identique aux autres applications ou créer un sélecteur commun doit être traité comme une évolution transversale du portail, et non par des changements isolés.

### Couverture de tests ajoutée

- Suivi AGO : 3 tests, dont les politiques d'habilitation et la double validation.
- Suivi Avis : 9 tests, dont les RPC protégées, les contrôles RLS et le bucket PDF privé.

Ces tests vérifient le code et les migrations statiquement ; ils ne remplacent pas des tests d'intégration sur Supabase.

## NOVACAB Compta / Process — contrôle des migrations partagées

- Comparaison des migrations SQL portant le même nom dans les deux applications : **20 fichiers communs, 20 strictement identiques**.
- Cela inclut les migrations actives `20261116_role_based_dossier_access.sql`, `20261117_pilotage_ago_records.sql` et `20270119_novacab_siren_required_and_unique.sql`.
- L'audit `npm run audit:shared` trouve 166 chemins communs : 108 identiques et 58 divergents. Les divergences touchent aussi bien des fichiers de documentation/configuration que des composants métier (AgeAgoPage, Administration, Bridge, styles, etc.). Elles ne doivent pas être synchronisées en bloc : plusieurs différences sont des adaptations propres à Compta ou Process. Chaque divergence doit être évaluée avant harmonisation.
- Tests Compta : **532 réussis, 0 échec**.

## Validation globale du monorepo

Commande exécutée : `npm run test:all`.

Résultat cumulé : **1 603 tests réussis, 1 ignoré, 0 échec** (1 604 tests comptabilisés). La suite couvre Core, Process, Compta, portail, UI, Auto-Saisie, Suivi Avis, Suivi AGO, Temps et Facturation.

La compilation Vite et les essais navigateur restent non validés, les dépendances Vite n'étant pas installées dans cet environnement.

## Complément 0.8.113 — harmonisation des en-têtes EBICS / tableaux Compta

### Demande visuelle
Reprendre le rectangle blanc de l'écran « Planning & Échéances » pour les en-têtes de synthèse comparables dans NOVACAB Compta, et supprimer le bandeau bleu dégradé de l'écran EBICS.

### Modification réalisée
- Les en-têtes `.adm-detail-head` des vues de synthèse et tableaux Compta utilisent désormais un fond blanc, un titre anthracite, un texte secondaire gris bleuté et une bordure discrète.
- Les boutons secondaires de ces en-têtes retrouvent un fond blanc et un texte foncé.
- La règle s'applique aux en-têtes de tableaux/synthèses administratifs partageant ce composant, EBICS compris.
- La vue de gestion des banques (`.adm-bank-management`) conserve son habillage propre ; elle n'est pas ciblée par cette règle.
- Adaptation de l'espacement sur petit écran.

### Vérifications
- Tests NOVACAB Compta : 532/532 réussis.
- Compilation Vite : non exécutée, dépendance Vite absente de `node_modules` dans cet environnement.
- Vérification navigateur / capture réelle : non exécutée.
- Aucun changement de données, de migration ou de configuration Supabase.
- La modification est limitée au CSS de NOVACAB Compta.
