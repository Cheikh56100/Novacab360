# Supabase central — migrations NOVACAB 360

Les migrations d'origine Process et Compta restent dans leurs répertoires applicatifs. Le dossier `supabase/migrations` centralise les migrations récentes effectivement appliquées et vérifiées sur le projet partagé `ybewryneaksqhtlagvxk`.

Migrations confirmées dans l'historique distant :

- `20261210220940_novacab360_initial_budget_billing_mode_20261210.sql` : mode de facturation du prospect et synchronisation initiale des budgets.
- `20261210221852_novacab360_restrict_internal_audit_and_unused_helpers_20261210.sql` : retrait de l'exécution directe des RPC internes d'audit et helpers inutilisés.
- `20261210222007_novacab360_storage_upload_mime_restrictions_20261210.sql` : restriction des types MIME autorisés sur les buckets privés de checklist et de procédures.

La réconciliation globale des historiques Process/Compta et la définition complète d'une chaîne centrale restent à réaliser avant toute fusion des anciennes migrations. Les répertoires `process-migrations-reference` restent des références et ne doivent pas être appliqués automatiquement.


Migrations complémentaires de la version 0.8.3, appliquées sur le projet partagé :

- `20261210222649_novacab360_lcbft_vigilance_client_scope_guard_20261210.sql`
- `20261210222830_novacab360_lcbft_case_lifecycle_client_scope_20261210.sql`
- `20261210222854_novacab360_lcbft_questionnaire_client_scope_guard_20261210.sql`
- `20261210222913_novacab360_lcbft_questionnaire_save_client_scope_guard_20261210.sql`
- `20261210223116_novacab360_revoke_orphan_invoice_atomic_rpc_20261210.sql`
- `20261210223151_novacab360_restrict_unused_active_cabinet_helper_20261210.sql`
- `20261210223206_novacab360_restore_policy_helper_execute_20261210.sql`
- `20261210223231_novacab360_revoke_powerbi_social_credentials_read_20261210.sql`
- `20261210223248_novacab360_restrict_powerbi_sensitive_operational_tables_20261210.sql`

Les deux migrations relatives à `_novacab_active_cabinet_member` sont conservées dans l'ordre exact de l'historique : le helper doit rester exécutable par `authenticated` car il est appelé par des policies RLS. Il n'est donc pas considéré comme un RPC interne à révoquer.


Migration préparée dans la version 0.8.8, **non appliquée** au projet partagé :

- `20270210100000_novacab_client_reference_history.sql` : journal append-only des changements d’identité, activité, contacts, dirigeants, bénéficiaires effectifs et responsabilités. La lecture est contrôlée par `pilotage_can_access_client_id(portefeuille_id, client_id)` et le membre actif du portefeuille. Avant application, vérifier la signature et les droits d’exécution de cette fonction sur le projet cible, puis appliquer en environnement de test.


## Modèle des prestations budgétaires — état distant contrôlé le 11/12/2026

Les tables `process_client_budget_services` et `process_client_budget_service_events` ainsi que les RPC `process_set_client_budget_service` et `process_client_budget_service_annual` existent déjà sur le projet partagé. RLS et privilèges ont été vérifiés en lecture seule. Le fichier Lot 5 reste dans l'historique Process et en copie de référence dans Compta ; la migration `novacab360_budget_service_active_unique_20261210` est présente dans l'historique distant mais son fichier source manque encore ici. Les définitions live des RPC sont plus strictes que le fichier Lot 5. Ne pas appliquer automatiquement ce fichier historique ; reconstruire d'abord la source canonique depuis le schéma distant. Voir `docs/PHASE-9-BUDGETS-CORE.md`.


## Réconciliation du modèle de prestations budgétaires (0.8.12)

- La migration `20261210215852_novacab360_budget_service_active_unique_20261210.sql` a été reconstituée depuis l'effet observé en base : index unique partiel `process_client_budget_services_one_active_per_service` sur `(portefeuille_id, client_id, service_code)` pour `effective_to IS NULL`. Cette version est déjà présente dans l'historique distant ; le fichier restaure la traçabilité source.
- Le Lot 5 initial reste sous `supabase/reference/budgets/20261129170400_novacab_lot05_budgets_myunisoft_REFERENCE_ONLY.sql`. Il n'est pas dans le répertoire des migrations actives, car il reflète une version historique et contient aussi des opérations MyUnisoft. Ne pas l'appliquer à nouveau au projet partagé.
- Les définitions live des RPC `process_set_client_budget_service` et `process_client_budget_service_annual` sont conservées dans `supabase/reference/budgets/20261211_live_budget_service_functions.sql` comme snapshot de référence, non comme migration. Elles incluent les gardes NULL et `search_path` vérifiés en base.
- Contrôles de données en lecture seule : 1 prestation, 1 événement `activated`, 0 dossier orphelin, 0 doublon de prestation active, 0 fréquence incohérente, 0 période inversée et 0 chevauchement d'historique.
- ACL confirmées : RLS activée sur les deux tables ; `authenticated` SELECT sans INSERT/UPDATE/DELETE ; `anon` sans SELECT. Les deux RPC sont `SECURITY DEFINER`, `search_path` fixé, exécutables par `authenticated`, non exécutables par `anon` ni `PUBLIC`.
- Aucun DDL, changement de privilège, migration ou donnée n'a été modifié dans Supabase pendant cette réconciliation. Utiliser `supabase/audit/verify-budget-services-readonly.sql` pour les contrôles postérieurs.

## Suivi Avis — persistance partagée (0.8.15)

Migration préparée dans la version 0.8.15, **non appliquée** au projet partagé :

- `20261211003500_novacab360_suivi_avis_persistence.sql` : historique des imports et lignes fiscales Suivi Avis, import idempotent par empreinte SHA-256, rapprochement SIREN côté serveur et RLS selon les droits dossier.

La migration ajoute deux tables et une RPC. Les collaborateurs ne peuvent lire que les lignes des dossiers auxquels les helpers RLS leur donnent accès ; les lignes non rapprochées ou ambiguës sont réservées aux profils disposant du périmètre complet. Les écritures directes sont révoquées et l'import passe par la RPC `pilotage_import_tax_notices`. Aucune API fiscale externe n'est utilisée. Appliquer cette migration avant de déployer le front-end 0.8.15.
