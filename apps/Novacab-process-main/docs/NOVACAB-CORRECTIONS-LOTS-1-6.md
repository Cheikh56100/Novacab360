# Novacab — Lots de correction 1 à 6

Date de préparation : 29 novembre 2026  
Périmètre : Novacab Process, Novacab Compta, fonctions Edge et migrations Supabase candidates.

## État général

Les six lots ont été préparés dans le code source et dans six scripts SQL ordonnés. Les scripts sont des **candidats de correction non appliqués**. Aucun changement n'a été effectué sur la base Supabase de production et aucune Edge Function n'a été déployée.

## Contenu par lot

### Lot 1 — Identité, rôles et invitations
- Retrait des bypass génériques `novacab.auth_team_sync` et `novacab.roles_backfill` du trigger d'équipe.
- L'exception `novacab.platform_roles_update` reste encadrée par une vérification indépendante `process_is_platform_owner()` et une liste blanche de colonnes.
- `process_platform_list_users()` devient strictement une lecture avec journalisation, sans accepter automatiquement une invitation.
- Activation d'invitation verrouillée et transactionnelle : identité Auth, e-mail, invitation, fiche équipe, mot de passe et statut sont vérifiés ensemble.
- Exposition de `ensure_current_user_team()` fermée aux rôles API car aucun appel applicatif n'a été trouvé dans les deux archives.

### Lot 2 — Transitions et délégations
- Création de transition par `pilotage_create_dossier_transitions(jsonb)` ; l'état initial est imposé côté serveur.
- Délégations nominatives, bornées dans le temps, révocables et vérifiées à chaque action.
- Validation sensible et transferts en masse réservés à un CDM, un administrateur ou un délégataire actif ; le demandeur ne peut pas valider sa propre demande.
- Passation obligatoire, confirmation du repreneur, date d'effet, contrôle de l'ancienne affectation, historique et journal événementiel transactionnels.
- Révocation de l'ancienne RPC de changement direct `pilotage_set_client_assignment`.
- Les panneaux d'affectation Process et Compta sont désormais en lecture seule ; les modifications passent par l'onglet Transitions.
- Les API de gestion des délégations sont fournies ; l'écran de gestion des délégations n'est pas encore intégré à l'interface.

### Lot 3 — Suppression définitive à quatre yeux
- Révocation de `DELETE` et `TRUNCATE` directs sur `public.clients` pour `PUBLIC`, `anon` et `authenticated`.
- Fonction d'exécution interne non appelable directement par les utilisateurs API ; l'approbation à quatre yeux reste le point d'entrée.
- Demandeur et approbateur distincts, validation nominative et confirmation du nom conservés.
- Ajout d'une file durable pour les fichiers Storage dont la suppression échoue après la suppression SQL.
- Ajout de l'Edge Function `client-storage-cleanup` pour tenter une reprise immédiate et conserver les échecs.

### Lot 4 — LCB-FT confidentiel et audit
- Lecture des déclarations et de l'historique via RPC journalisées.
- Écriture via `lcbft_save_confidential_declaration()` ; le portefeuille et le client sont dérivés du dossier côté serveur.
- Révocation des accès directs aux tables de déclarations et d'historique.
- Snapshots d'audit en liste blanche : les notes restreintes et références du coffre ne sont pas copiées dans l'historique.
- Le composant Process a été adapté aux RPC.

### Lot 5 — Budgets et MyUnisoft
- Révocation des privilèges `TRUNCATE` sur budgets et tables de staging/rapprochement MyUnisoft.
- Les écritures MyUnisoft passent par les fonctions serveur/Edge ; les rôles applicatifs gardent la lecture selon les policies RLS.
- Nouveau modèle additif de prestations versionnées : comptabilité, box, paie, bilan et AG/AGO.
- Bilan et AG/AGO sont séparés ; une date d'effet est obligatoire ; les anciennes périodes sont conservées.
- Calcul annuel proratisé ; paie = nombre mensuel de bulletins × prix unitaire HT × 12, proratisé sur la période active.
- API front-end ajoutée dans Process et Compta.
- **Non terminé fonctionnellement :** l'écran budgétaire existant n'a pas encore été basculé sur ce nouveau modèle et aucune ventilation automatique de l'ancien montant `bilan_ag_ht` n'est faite, car sa séparation Bilan/AG est impossible sans donnée source.

### Lot 6 — Lettres de mission, Yousign et SharePoint
- La déclaration `signed` via l'ancienne RPC utilisateur est bloquée ; seule la synchronisation serveur service_role peut la produire après interrogation de l'API Yousign.
- L'enregistrement d'une demande Yousign et son passage à `sent` sont atomiques et réalisés par une RPC service_role après vérification de la session et de l'appartenance au portefeuille.
- Ajout de `sharepoint-scan`, qui indexe les fichiers présents sous `<racine>/<dossier client>/DP/Lettre de mission`.
- L'index conserve les métadonnées et le lien SharePoint, avec accès limité au portefeuille et au dossier.
- **Limite importante :** le scanner détecte la présence d'un fichier ; il ne prouve pas que les signatures client et expert sont authentiques. Il ne met donc pas automatiquement le statut signé à vrai.
- **Configuration manquante :** secrets Microsoft Graph, drive ID, chemin racine SharePoint et règle exacte de nommage des dossiers clients. Aucun secret n'a été inventé.
- **Devizen :** aucune API/webhook Devizen ni preuve de signature n'était disponible dans les sources. L'intégration Devizen reste à connecter.
- L'interface de consultation SharePoint et la planification périodique du scanner ne sont pas encore intégrées.

## Ordre des scripts SQL

1. `20261129170000_novacab_lot01_identity_roles_invitations.sql`
2. `20261129170100_novacab_lot02_transitions_delegations.sql`
3. `20261129170200_novacab_lot03_client_deletion_four_eyes.sql`
4. `20261129170300_novacab_lot04_lcbft_confidential_audit.sql`
5. `20261129170400_novacab_lot05_budgets_myunisoft.sql`
6. `20261129170500_novacab_lot06_engagement_letters_yousign_sharepoint.sql`

Ne pas appliquer ces scripts avant la revue des définitions réellement présentes sur Supabase. Le suivi distant `supabase_migrations.schema_migrations` est absent dans les résultats précédents ; il ne faut pas lancer `supabase db push`, `migration repair` ou rejouer les migrations historiques à l'aveugle.

## Vérifications exécutées sur les archives

- Novacab Process : **692 tests réussis, 0 échec, 1 test ignoré**.
- Novacab Compta : **269 tests réussis, 0 échec, 0 ignoré**.
- Vérification syntaxique TypeScript (`tsc --noEmit --noCheck`) sur les quatre Edge Functions modifiées/ajoutées : réussie.
- Vérification syntaxique Node sur les modules API JavaScript ajoutés : réussie.
- Les tests sont des tests unitaires/statique de code. Ils ne remplacent pas une exécution SQL sur une base PostgreSQL.

## Vérifications non exécutées

- Aucun script SQL n'a été exécuté sur Supabase.
- Aucun test d'intégration PostgreSQL/RLS n'a été exécuté.
- Aucun build Vite n'a été lancé : les dossiers d'archives ne contiennent pas `node_modules`, et aucune installation n'a été faite.
- Les Edge Functions n'ont pas été déployées.
- L'accès Microsoft Graph n'a pas pu être testé faute de secrets et d'identifiants de site/drive.

## Condition avant livraison de production

Faire un rapprochement final des signatures et corps de fonctions avec les définitions distantes, puis exécuter les six scripts sur une base de test/snapshot et réaliser les tests de droits avec les rôles anon, authenticated, service_role, admin, CDM, expert, collaborateur et délégataire. Le ZIP fourni est un lot de préparation technique, pas une autorisation de déploiement.
