# Recette de sécurité LCB-FT — v0.6.38

## Objet et périmètre

Cette recette porte exclusivement sur l'espace interne de suivi confidentiel des déclarations de soupçon livré en v0.6.37. Elle ne crée aucun parcours client distant et ne remplace ni la procédure interne du cabinet ni les obligations applicables. Elle doit être exécutée dans un environnement Supabase de recette, avec des comptes de test distincts. Ne pas utiliser de déclaration réelle ni de données personnelles réelles.

**Important :** le présent kit prépare et structure les contrôles ; il ne prétend pas que les contrôles d'accès ont été exécutés sur le projet Supabase du cabinet. Aucun accès à ce projet ni aucune migration distante n'a été utilisé pour cette livraison.

## Préconditions

- La migration `20261207_pilotage_lcbft_declarations_confidentielles.sql` est appliquée dans le projet Supabase de recette.
- Les migrations précédentes LCB-FT sont présentes.
- Trois comptes authentifiés distincts sont disponibles :
  - `expert_test` : membre actif, rôle `expert` ;
  - `collaborateur_test` : membre actif, rôle ordinaire sans `expert`, `associe`, `admin` ou `super_admin` ;
  - `autre_portefeuille_test` : membre actif habilité, mais rattaché à un autre portefeuille.
- Un dossier fictif de test existe dans le portefeuille de l'expert. Aucun rapport ou contenu de déclaration réel ne doit être utilisé.
- Les tests API sont exécutés avec les jetons de chaque compte, jamais avec `service_role`.

## Matrice de recette

Le journal technique des fiches est conçu en mode **append-only** : chaque création ou modification ajoute un instantané ; les lignes d’historique ne doivent pas pouvoir être modifiées ou supprimées par les rôles applicatifs.

| Contrôle | Compte / action | Résultat attendu | Statut |
|---|---|---|---|
| Accès habilité | Expert ouvre l'espace et lit le dossier de son portefeuille | Accès autorisé | À exécuter |
| Création | Expert crée une fiche avec référence fictive | Création autorisée et événement `created` ajouté à l'historique | À exécuter |
| Modification | Expert modifie l'état ou la note minimale | Modification autorisée et événement `updated` ajouté | À exécuter |
| Collaborateur | Collaborateur tente d'ouvrir la page et d'interroger directement les deux tables REST | Aucune donnée retournée ; écriture refusée (403/401 ou zéro ligne selon l'opération et le client) | À exécuter |
| Autre portefeuille | Compte habilité d'un autre portefeuille tente de lire le dossier de test | Aucune donnée retournée ; écriture refusée | À exécuter |
| Historique | Expert tente `UPDATE` puis `DELETE` sur une ligne d'historique | Refusé par les privilèges SQL | À exécuter |
| Suppression de fiche | Expert tente `DELETE` sur une fiche | Refusé par les privilèges SQL | À exécuter |
| Immutabilité | Expert tente de modifier `case_id`, `client_id`, `portefeuille_id` ou `created_by_user_id` | Transaction refusée par le trigger | À exécuter |
| Export ordinaire | Exporter les listes, tableaux de bord et historiques ordinaires | Aucune référence, note ou ligne de déclaration confidentielle | À exécuter |
| Historique général | Consulter l'historique général du dossier | Aucun événement confidentiel affiché | À exécuter |
| Session expirée | Rejouer une requête sans session valide | Accès refusé | À exécuter |
| Révocation | Désactiver le membre de test puis retenter une lecture | Accès refusé | À exécuter |

Pour les contrôles REST, utiliser les endpoints `/rest/v1/lcbft_confidential_declarations` et `/rest/v1/lcbft_confidential_declaration_history` avec le jeton du compte concerné. Ne jamais copier un jeton de production dans un compte-rendu. Le comportement exact (403 ou liste vide) dépend du type de requête et de la configuration PostgREST ; le critère de sécurité est qu'aucune donnée protégée ne soit divulguée et qu'aucune écriture non autorisée ne réussisse.

## Contrôles SQL en lecture seule

Exécuter dans le SQL Editor de l'environnement de recette avec un compte administrateur. Ces requêtes inspectent la configuration ; elles ne simulent pas RLS pour les utilisateurs et ne prouvent donc pas à elles seules les tests d'accès ci-dessus.

```sql
-- 1. RLS activé sur les deux tables
select c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'lcbft_confidential_declarations',
    'lcbft_confidential_declaration_history'
  )
order by c.relname;

-- 2. Policies effectivement installées
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'lcbft_confidential_declarations',
    'lcbft_confidential_declaration_history'
  )
order by tablename, policyname;

-- 3. Privilèges accordés aux rôles API
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'lcbft_confidential_declarations',
    'lcbft_confidential_declaration_history'
  )
  and grantee in ('anon', 'authenticated', 'public')
order by table_name, grantee, privilege_type;

-- 4. Triggers de contrôle et d'historisation
select event_object_table, trigger_name, event_manipulation,
       action_timing, action_statement
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table in (
    'lcbft_confidential_declarations',
    'lcbft_confidential_declaration_history'
  )
order by event_object_table, trigger_name;
```

### Lecture des résultats SQL

- `relrowsecurity` doit être `true` pour les deux tables.
- Les policies de lecture/écriture doivent réserver les opérations aux membres actifs et aux rôles habilités, et vérifier le portefeuille ainsi que le rattachement au dossier.
- `authenticated` ne doit avoir que `SELECT`, `INSERT`, `UPDATE` sur la table des fiches, et `SELECT` sur l'historique. Aucun privilège `DELETE` ou `TRUNCATE` ne doit être accordé à `anon` ou `authenticated`.
- Les triggers de mise à jour et d'audit doivent être présents sur la table des fiches.

## Limites techniques connues — points bloquants avant production

1. **Journalisation des consultations : non implémentée.** Le journal actuel trace les créations et modifications, pas les lectures. Une simple écriture de log déclenchée par le navigateur ne constituerait pas une preuve exhaustive, car un appel REST direct pourrait la contourner. Il faut choisir et valider une architecture de journalisation serveur adaptée à l'environnement Supabase (journal d'audit/extension disponible ou couche serveur imposant les lectures), puis vérifier sa résistance à la falsification et sa rétention.
2. **Chiffrement applicatif dédié : non implémenté.** Les champs de suivi et les instantanés d'historique sont stockés en base selon le chiffrement au repos fourni par l'infrastructure, mais ne sont pas chiffrés de bout en bout par l'application. Ne pas saisir le texte intégral du signalement ni des détails sensibles dans `restricted_note`. Conserver le document complet dans un coffre-fort externe validé, avec chiffrement, habilitations nominatives, journal d'accès et sauvegardes contrôlées.
3. **Le cloisonnement RLS ne remplace pas la revue de configuration.** Vérifier les fonctions `pilotage_my_portefeuille()` et `pilotage_my_roles()`, la table `team`, les rôles effectifs, les droits du propriétaire SQL et les éventuelles politiques plus permissives déjà présentes.
4. **Pas de validation juridique / conformité incluse.** Le cabinet doit valider la procédure, les personnes habilitées, la durée de conservation, les règles de secret et les modalités d'accès au coffre documentaire.

## Procès-verbal de recette

Renseigner pour chaque ligne de la matrice : date, environnement, identifiant technique non nominatif du testeur, résultat observé, preuve expurgée et décision (conforme / anomalie / non testé). Ne jamais joindre de rapport de soupçon réel, de contenu sensible, de JWT ou de clé API.

**Décision de mise en production :** ne pas prononcer la conformité complète tant que tous les tests d'accès négatifs et positifs ne sont pas passés, que les anomalies ne sont pas corrigées, et que les sujets de journalisation des consultations et de protection du contenu dans le coffre externe ne sont pas validés par le cabinet.

## Complément v0.6.39 — contrôles après durcissement
Après application de la migration v0.6.39 en recette, exécuter `supabase/diagnostics/20261209_lcbft_confidential_security_postcheck.sql`. Attendus : les fonctions de trigger ne sont exécutables ni par `anon` ni par `authenticated` ; la RPC de journalisation reste exécutable par `authenticated` ; `snapshots_containing_sensitive_fields` vaut zéro. Vérifier également les politiques de lecture de l'historique et de modification des fiches dans les définitions retournées.

La journalisation d'ouverture déclenchée par l'interface est une trace d'usage de l'application, pas un audit exhaustif : une lecture REST directe ne passe pas par ce code navigateur et peut ne pas créer d'événement de journalisation.
