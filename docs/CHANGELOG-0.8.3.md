# NOVACAB 360 — Version 0.8.3

## Durcissement LCB-FT

- `lcbft_vigilance_save` vérifie l'accès effectif au dossier client avant l'enregistrement de l'évaluation.
- La clôture, la réouverture et le démarrage d'un nouveau cycle contrôlent à la fois le portefeuille et l'accès au dossier client.
- La création, la sauvegarde et les transitions du questionnaire vérifient l'accès au dossier parent, tout en conservant la validation nominative et le contrôle à quatre yeux existants.

## Facturation et droits Power BI

- La RPC legacy `create_invoice_atomic` est orpheline : aucune dépendance SQL n'a été trouvée et les tables `public.invoices` / `public.invoice_items` référencées ne sont pas présentes. Son exécution par `anon` et `authenticated` est révoquée ; `service_role` reste autorisé.
- Les grants `SELECT` du rôle `powerbi_readonly` sont retirés des tables d'accès organismes sociaux, coffre d'identifiants, journaux d'accès confidentiels, accès NFI, couverture EBICS et droits applicatifs.
- Le rôle Power BI ne disposait pas de `BYPASSRLS` et aucune policy ne lui accordait d'accès sur ces tables ; la révocation applique le moindre privilège au niveau des grants.
- Le helper `_novacab_active_cabinet_member` reste exécutable par `authenticated` car il est appelé directement par des policies RLS de `clients` et `legal_requests`. Il ne doit pas être révoqué sans réécriture préalable de ces policies.

## État distant vérifié au 10 décembre 2026

- 188 tables publiques avec RLS activé ; 0 table publique sans RLS.
- 212 fonctions `SECURITY DEFINER` recensées ; 0 exécutable par `anon`, 0 exécutable par `PUBLIC`, 0 sans `search_path` fixe.
- 144 fonctions `SECURITY DEFINER` restent exécutables par `authenticated`. Le linter les signale de manière générique ; elles doivent être revues individuellement selon leur usage RPC ou policy RLS. Ne pas révoquer globalement.
- 11 tables RLS sans policy restent des tables techniques/service-only ; elles ne donnent aucun droit `anon` ou `authenticated`.
- Aucun doublon de rattachement `team.auth_user_id` détecté.
- Les grants Power BI sur les neuf tables sensibles ciblées sont absents après migration.

## Point restant côté configuration Supabase

`auth_leaked_password_protection` reste désactivé. Aucun outil de configuration Auth disponible dans cette session ne permet de le modifier. Activation à faire dans Supabase Dashboard → Authentication → Settings → Password Security → Leaked Password Protection.

## Inventaire de mutualisation actualisé

- Process : 870 fichiers ; Compta : 579 fichiers.
- 165 chemins communs : 107 identiques et 58 divergents.
- Le manifeste source et le CSV SHA-256 des fichiers communs ont été actualisés.
- Les 58 divergences sont conservées et ne sont pas fusionnées automatiquement : elles nécessitent une revue fonctionnelle avant extraction dans CORE.

## Tests de non-régression exécutés

- CORE : 21 tests réussis sur 21.
- Process : 760 tests réussis, 1 test ignoré volontairement, 0 échec.
- Compta : 320 tests réussis sur 320.
- Total : 1 101 tests réussis, 1 test ignoré, 0 échec.

Les suites ont été exécutées avec les packages workspace locaux reliés dans l'environnement de test.

## Limites de validation

Les migrations ont été appliquées et leurs définitions/ACL vérifiées à distance. Les tests fonctionnels avec de vrais comptes utilisateurs et les scénarios de paiement réel n'ont pas été exécutés. Les builds Vite n'ont pas été exécutés dans cette tranche, les dépendances applicatives n'étant pas installées dans l'environnement. Les historiques complets des migrations historiques Process et Compta restent à réconcilier avant toute fusion globale.
