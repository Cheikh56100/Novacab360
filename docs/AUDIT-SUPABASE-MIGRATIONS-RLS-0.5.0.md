# NOVACAB 360 — Audit SQL, migrations et sécurité (v0.5.0)

Date de l'audit : 10 décembre 2026  
Périmètre : archives sources NOVACAB Process et NOVACAB Compta fournies dans la conversation. Analyse statique des fichiers SQL actifs sous `supabase/migrations/`. Aucune connexion au projet Supabase en production et aucune écriture distante.

## 1. Résumé exécutif

| Indicateur | Process | Compta |
|---|---:|---:|
| Migrations actives dans l'archive | 141 | 35 |
| Instructions CREATE TABLE repérées | 113 | 31 |
| Noms de tables distincts créés | 109 | 31 |
| Instructions CREATE POLICY repérées | 292 | 126 |
| Noms de politiques distincts | 261 | 119 |
| Migrations contenant ENABLE ROW LEVEL SECURITY | 67 | 19 |
| Définitions de fonctions SQL repérées | 185 | 32 |
| Noms de fonctions distincts | 135 | 27 |
| Définitions SECURITY DEFINER repérées | 160 | 27 |
| SECURITY DEFINER sans SET search_path repéré | 0 | 0 |

Les nombres de tables, politiques et fonctions sont des occurrences dans les migrations, pas le décompte garanti des objets actuellement installés en base. Des migrations successives peuvent modifier ou remplacer les mêmes objets.

## 2. Réconciliation des migrations

- 141 migrations actives dans Process.
- 35 migrations actives dans Compta.
- 20 noms de migrations présents dans les deux applications ; les 20 paires ont un SHA-256 identique.
- 121 migrations spécifiques à Process.
- 15 migrations spécifiques à Compta.
- 156 noms de migrations uniques après déduplication des 20 paires communes.

Conclusion : les 20 migrations communes ne doivent être représentées qu'une fois dans un historique CORE canonique. Les 136 migrations spécifiques restent à conserver dans le catalogue commun, mais leur ordre d'exécution doit être établi en tenant compte des dépendances réelles et de l'historique déjà appliqué.

**Ne pas lancer les 156 migrations comme un lot sur la base existante.** Le fait que les deux applications commentent l'usage d'un projet Supabase partagé ne prouve pas l'état réel de `supabase_migrations.schema_migrations`.

## 3. Écarts critiques à arbitrer

### 3.1 Six fonctions SQL communes ont des définitions différentes

Les noms de fonctions suivants sont présents dans les deux applications, mais leurs définitions ne sont pas toutes identiques :

1. `public.pilotage_can_access_client_data`
2. `public.pilotage_create_client_from_prospect`
3. `public.pilotage_list_opening_team`
4. `public.pilotage_sync_initial_client_budget`
5. `public.process_is_admin`
6. `public.process_notify_admin_request`

Les détails des fichiers et empreintes des définitions sont dans `AUDIT-FONCTIONS-DIVERGENTES-0.5.0.csv`.

La définition Process contient des évolutions supplémentaires pour certaines fonctions. Cela ne suffit pas à décider automatiquement qu'elle doit remplacer celle de Compta : il faut comparer les appels applicatifs, les signatures, les droits et les effets métier avant arbitrage.

### 3.2 Tables communes

Quatorze noms de tables sont créés dans les migrations des deux applications, notamment :
- `public.dossier_client_profile`
- `public.dossier_flag_access_log`
- `public.dossier_flag_actions`
- `public.dossier_flags`
- `public.fee_invoices`
- `public.novacab_communications`
- `public.novacab_pop_acknowledgements`
- `public.novacab_pop_dismissals`
- `public.novacab_pops`
- `public.pilotage_ago_records`
- `public.pilotage_client_assignment_history`
- `public.pilotage_fe_platform_history`
- `public.process_admin_notifications`
- `public.process_admin_requests`

Ces tables doivent être considérées comme des objets de base partagés ; les migrations qui les modifient doivent être gérées dans un seul historique canonique.

## 4. Sécurité RLS — constats statiques

- Des instructions `ENABLE ROW LEVEL SECURITY` apparaissent dans 67 migrations Process et 19 migrations Compta.
- Aucune instruction `FORCE ROW LEVEL SECURITY` n'a été repérée dans les migrations actives analysées.
- 160 définitions `SECURITY DEFINER` ont été repérées dans Process et 27 dans Compta.
- Dans les blocs de fonctions reconnus par l'analyseur, toutes les définitions `SECURITY DEFINER` comportent une clause `SET search_path`.

Ces constats sont encourageants mais ne constituent pas une certification de sécurité. Ils ne prouvent ni que toutes les tables sensibles ont RLS activé dans la base actuelle, ni que les politiques installées sont correctes, ni que les droits effectifs des rôles sont conformes.

À contrôler sur la base réelle :
- tables publiques sans RLS ;
- tables RLS sans politique ou avec politique trop permissive ;
- politiques `USING` / `WITH CHECK` et rôles concernés ;
- droits `GRANT` effectifs ;
- fonctions `SECURITY DEFINER`, propriétaire, `search_path`, EXECUTE accordé à `anon`/`authenticated` ;
- rôles avec `BYPASSRLS` ;
- tables, vues et fonctions exposées via l'API.

## 5. Configuration Supabase

Les fichiers `supabase/config.toml` déclarent :
- Process : `project_id = "novacab-process"`.
- Compta : `project_id = "novacab-compta"`.

Les commentaires des deux fichiers indiquent qu'ils doivent être liés au projet Supabase partagé. Le code client de Process et Compta contient une référence de projet commune `ybewryneaksqhtlagvxk`.

Le `project_id` du fichier CLI est un identifiant local de configuration ; il ne remplace pas la vérification du lien CLI effectif. Avant toute commande de migration, il faudra confirmer le projet lié avec `supabase projects list` / `supabase status` dans chaque dépôt et comparer l'historique distant.

## 6. Dates de migrations

Les archives contiennent des migrations nommées jusqu'au 9 février 2027, alors que la date de cet audit est le 10 décembre 2026. Les noms de fichiers ne permettent pas de déterminer si elles ont été appliquées, préparées ou ajoutées par anticipation.

Ne pas supposer qu'une migration datée ultérieure est déjà en production. L'historique distant doit être la source de vérité.

## 7. Plan de consolidation recommandé

### Étape A — Lecture seule sur le projet réel
1. Exécuter `DIAGNOSTIC-SUPABASE-LECTURE-SEULE-NOVACAB360.sql`.
2. Exporter la liste des migrations distantes.
3. Exporter les tables/RLS/policies, fonctions et privilèges effectifs.
4. Comparer les résultats avec les catalogues statiques fournis.

### Étape B — Construire l'historique CORE sans exécution
1. Définir un seul dossier `supabase/migrations` canonique.
2. Enregistrer chaque migration source avec son origine et son SHA-256.
3. Dédupliquer les 20 migrations identiques.
4. Arbitrer les six fonctions divergentes.
5. Cartographier les dépendances entre migrations.
6. Établir une table de correspondance entre migration source et version canonique.

### Étape C — Déploiement maîtrisé
1. Préparer une migration de consolidation seulement après comparaison à la base réelle.
2. Tester sur une copie/staging du projet.
3. Vérifier les RLS, RPC, Edge Functions, Realtime et parcours applicatifs.
4. Faire valider le plan de bascule et de retour arrière.
5. N'appliquer en production qu'après validation explicite.

## 8. Livrables de cet audit

- `AUDIT-MIGRATIONS-SQL-0.5.0.csv` : 176 lignes d'inventaire des migrations et empreintes.
- `AUDIT-FONCTIONS-DIVERGENTES-0.5.0.csv` : les six fonctions communes à arbitrer.
- `DIAGNOSTIC-SUPABASE-LECTURE-SEULE-NOVACAB360.sql` : requêtes de diagnostic non destructives.
- `AUDIT-SUPABASE-MIGRATIONS-RLS-0.5.0.md` : ce rapport.

## 9. Limites

Cet audit est une analyse statique des archives fournies. Il n'a pas :
- interrogé la base Supabase réelle ;
- vérifié les migrations marquées comme appliquées ;
- exécuté PostgreSQL sur l'ensemble des migrations ;
- testé les permissions avec de vrais comptes Admin, Chef de mission et Collaborateur ;
- effectué de déploiement ou de modification distante.

La consolidation de l'historique est donc préparée, mais aucun script de fusion exécutable en production n'est produit à ce stade.


## 10. Lecture fonctionnelle des six écarts de fonctions

La comparaison des définitions montre que les six écarts ne sont pas tous de même nature :

| Fonction | Nature de l'écart | Point à décider |
|---|---|---|
| `pilotage_can_access_client_data` | Métier / accès | Process retire la vérification d'affectation directe via `directeurMission_id`. Vérifier que le rôle d'équipe remplace bien cette règle dans tous les cas. |
| `pilotage_create_client_from_prospect` | Métier / sécurité | Process ajoute un contrôle des rôles approbateurs et interdit l'auto-approbation sauf paramétrage. Compta conserve un commentaire indiquant qu'aucune validation distincte n'est requise. Décision métier obligatoire avant unification. |
| `pilotage_list_opening_team` | Présentation principalement | Les deux corps inspectés appliquent le même contrôle d'authentification, de portefeuille et renvoient les membres actifs. L'écart paraît essentiellement de formatage. |
| `pilotage_sync_initial_client_budget` | Calcul financier | Process utilise `vat_billing_rate` du prospect ; Compta déduit un taux de 0 % ou 20 % à partir du régime TVA. Le choix affecte le budget initial et doit être arbitré selon la règle tarifaire validée. |
| `process_is_admin` | Sécurité / habilitations | Process normalise plusieurs rôles et les rôles additionnels ; Compta délègue à `pilotage_is_full_dossier_manager`. Il faut définir une matrice de rôles unique, sans élargir les droits par accident. |
| `process_notify_admin_request` | Notifications / rôles | Process notifie aussi certaines modifications de demande et normalise les rôles ; Compta ne notifie que les changements de statut ou de note de clôture. Choisir le comportement attendu et vérifier les triggers. |

Priorité d'arbitrage : `process_is_admin`, `pilotage_can_access_client_data`, `pilotage_create_client_from_prospect`, puis le calcul de TVA. L'écart de `pilotage_list_opening_team` peut être harmonisé après vérification des tests. La notification peut être unifiée après validation des événements attendus.
