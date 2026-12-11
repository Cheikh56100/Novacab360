# NOVACAB 360 — Audit RLS table par table (0.7.0)

**Date de l'analyse :** 10 décembre 2026  
**Sources :** migrations SQL extraites des archives Process et Compta fournies, plus code applicatif du monorepo 0.6.0.  
**Nature :** audit statique des sources. Aucun état de la base distante n'a été lu.

## 1. Résultat de l'inventaire

- **133 tables/références de tables** repérées dans les sources, dont les objets gérés par Supabase Storage et deux tables de tâches préexistantes référencées sans définition complète dans les migrations livrées.
- **130 tables** disposent d'une instruction explicite ou dynamique `ENABLE ROW LEVEL SECURITY` dans les sources analysées. Deux tables de tâches préexistantes (`novacab_mission_tasks`, `novacab_mission_events`) ont des policies modifiées mais aucune activation RLS n'est présente dans les migrations fournies ; leur état réel est donc inconnu. `storage.objects` est gérée par Supabase Storage et doit être vérifiée séparément.
- **547 occurrences explicites** de création de policies sont détectées par analyse statique, auxquelles s'ajoutent **7 policies générées dynamiquement** pour les encaissements. Ce nombre inclut les copies Process/Compta, les réécritures historiques et les politiques réinstallées ; ce n'est pas le nombre de policies actuellement actives dans PostgreSQL.
- Les politiques générées dynamiquement pour le moteur d'encaissement et le moteur de procédures sont ajoutées explicitement à l'inventaire analytique.
- Aucun `FORCE ROW LEVEL SECURITY` explicite n'a été trouvé dans les migrations analysées.

Les deux CSV joints donnent le détail table par table et policy par policy, avec les fichiers sources. Les expressions `USING` / `WITH CHECK` sont des extraits statiques ; elles ne prouvent pas la configuration réellement appliquée.

## 2. Constats prioritaires


### P1 — RLS non démontré sur les tables de tâches préexistantes

La migration `20261124_novacab_shared_tasks_extension.sql` crée ou remplace plusieurs policies sur `public.novacab_mission_tasks` et `public.novacab_mission_events`, mais aucune instruction `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` n'a été trouvée dans les migrations fournies pour ces deux tables. Le script en lecture seule `CHECK-HARMONISATION-TASKS-RLS.sql` demande explicitement de contrôler `pg_class.relrowsecurity`, `pg_class.relforcerowsecurity` et `pg_policies` avant d'appliquer l'extension.

**Conclusion :** ne pas affirmer que ces deux tables sont protégées simplement parce qu'elles possèdent des policies. Si `relrowsecurity=false` sur la base réelle, les policies ne filtrent pas les accès. Le contrôle distant est bloquant avant la mise en production du planning/tâches partagés.

### P1 — POP partagées : lecture globale des POP et des accusés

Dans `20261203_novacab_pops_partagees.sql`, les deux policies suivantes utilisent `USING (true)` pour le rôle `authenticated` :

- `novacab_pops` : tous les utilisateurs authentifiés peuvent lire toutes les POP.
- `novacab_pop_acknowledgements` : tous les utilisateurs authentifiés peuvent lire tous les accusés de lecture, y compris les identifiants des lecteurs.

Le partage Process/Compta est explicitement voulu par le commentaire de migration. En revanche, la source ne précise pas que le partage doit traverser tous les portefeuilles/cabinets. Il faut trancher le périmètre : global NOVACAB, ou limité au portefeuille. À défaut de décision, ne pas modifier silencieusement le comportement.

**Recommandation :** si les POP sont propres à un cabinet, ajouter `portefeuille_id` à `novacab_pops` et le vérifier via un membre actif dans les policies ; limiter la lecture des accusés au même portefeuille, et idéalement à l'auteur de l'accusé / aux administrateurs habilités selon le besoin métier. Si elles sont volontairement globales, documenter explicitement la visibilité transversale et éviter d'exposer les accusés individuels à tous.

### P1 — Données confidentielles LCB-FT

Les migrations dédiées créent des policies distinctes pour `lcbft_confidential_declarations`, l'historique et le journal d'accès. Elles vérifient le portefeuille courant, le statut actif du membre, les rôles `expert`, `associe`, `admin`, `super_admin` et le rattachement au cas. Le durcissement du 9 décembre 2026 ajoute le contrôle du rattachement avant/après UPDATE et réduit la liste blanche des snapshots d'historique.

**Point de vigilance :** la liste des rôles autorisés est codée directement dans plusieurs policies et RPC. Elle doit être raccordée à la permission canonique `lcbft.confidential.read` / `lcbft.confidential.manage`, sans élargir le périmètre pendant la centralisation.

### P1 — Suppression définitive client : circuit quatre yeux

Les migrations `20270126_process_client_permanent_delete_four_eyes.sql` et `20261129170200_novacab_lot03_client_deletion_four_eyes.sql` :

- retirent l'accès direct à la table des demandes ;
- exposent les opérations via RPC `SECURITY DEFINER` ;
- interdisent au demandeur de valider sa propre demande ;
- révoquent le `DELETE` direct sur `public.clients` et ferment la fonction physique aux rôles API.

Le contrôle est cohérent avec la règle métier déjà validée. Il faut conserver cette frontière dans le schéma CORE et tester les privilèges réels après migration.

### P2 — Tables plateforme sans policies directes

`process_platform_owners` et `process_platform_audit_log` ont RLS activé, aucune policy directe, et un `REVOKE ALL` pour `PUBLIC`, `anon`, `authenticated`. C'est un refus d'accès direct volontaire ; les RPC propriétaire constituent le chemin prévu. Ne pas ajouter de policy générale pour « faciliter » l'interface.

`pilotage_client_deletion_requests` et `pilotage_client_deletion_storage_cleanup` suivent le même principe de restriction directe, avec accès via RPC ou `service_role`.

### P2 — Portefeuille et `super_admin` dans les policies dynamiques d'encaissement

La migration `20261118_pilotage_encaissements_import_bancaire.sql` génère une policy `FOR ALL` sur sept tables. Le prédicat autorise un membre actif si son portefeuille correspond, **ou si `tm.role = 'super_admin'`**. C'est un bypass transversal historique à documenter et à remplacer par la distinction canonique entre rôle métier et propriétaire de plateforme si le besoin réel est un accès transversal de plateforme.

Ne pas retirer ce bypass sans inventorier les comptes et les usages existants : le changement peut bloquer des traitements d'administration.

### P2 — Multiplicité des migrations Process / Compta

Plusieurs migrations partagées existent dans les deux archives. Les copies identiques n'impliquent pas qu'elles doivent être appliquées deux fois au même projet. Les migrations avec `DROP POLICY` puis `CREATE POLICY` peuvent remplacer la policy existante ; les autres peuvent échouer en cas de réexécution. Une chronologie canonique unique doit être établie avant fusion.

## 3. Couverture et zones à contrôler

1. Vérifier les 130 tables inventoriées dans `pg_class` / `pg_tables` et `pg_class.relrowsecurity` sur le projet distant.
2. Comparer les policies actives de `pg_policies` à `AUDIT-RLS-POLICIES-0.7.0.csv` et à l'historique de migrations appliquées.
3. Contrôler les privilèges effectifs `anon`, `authenticated`, `service_role`, en particulier `DELETE`, `TRUNCATE`, `EXECUTE` sur les RPC sensibles et les tables sans policy.
4. Tester avec deux portefeuilles distincts, un membre actif, un membre inactif, un collaborateur affecté/non affecté, un admin de cabinet, un expert et un propriétaire de plateforme.
5. Vérifier le Storage : RLS effectif sur `storage.objects`, policies, buckets, préfixes portefeuille/client, suppression et téléchargements signés.
6. Vérifier en priorité `relrowsecurity` sur `novacab_mission_tasks` et `novacab_mission_events` ; le script de contrôle livré existe déjà.
7. Vérifier les RPC `SECURITY DEFINER` : `search_path`, droits EXECUTE, vérification explicite de `auth.uid()`, périmètre portefeuille, contrôles d'entrée et journalisation.

## 4. Limites de l'analyse

- Les politiques historiques peuvent être remplacées ou supprimées par des migrations ultérieures ; le CSV recense des occurrences de source, pas l'état final calculé.
- Les blocs PL/pgSQL qui fabriquent des policies dynamiquement ne sont pas tous interprétables par un parseur regex. Les deux ensembles dynamiques identifiés ont été ajoutés manuellement avec leur expression logique.
- Les policies Storage et les droits des rôles SQL doivent être vérifiés sur la base réelle.
- Le propriétaire de table, `BYPASSRLS`, les privilèges de fonction et le rôle de connexion peuvent modifier le comportement effectif.
- Aucune migration n'a été exécutée ; aucun changement n'a été apporté à Supabase.

## 5. Prochaine étape

Exécuter le diagnostic SQL en lecture seule déjà livré dans `docs/DIAGNOSTIC-SUPABASE-LECTURE-SEULE-NOVACAB360.sql`, exporter les résultats `RLS`, `POLICIES`, `GRANTS`, `FUNCTIONS` et `MIGRATIONS`, puis comparer ces résultats à cet inventaire avant de préparer la moindre migration de correction.
