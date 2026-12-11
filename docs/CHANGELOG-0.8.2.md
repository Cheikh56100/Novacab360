# NOVACAB 360 — Version 0.8.2

## Sécurité Supabase — migrations appliquées sur le projet partagé
- Migration de facturation initiale 0.8.1 confirmée dans l’historique Supabase.
- Révocation de l’exécution directe par `authenticated` de `audit_product_event` et de trois helpers internes non appelés directement par les applications. Les appels imbriqués depuis les fonctions `SECURITY DEFINER` propriétaires restent possibles.
- Restriction des types MIME autorisés sur les buckets privés `documentary-checklists` et `pilotage-procedure-files` aux PDF, images courantes, fichiers Word, Excel et texte.
- Ajout du filtre de types correspondant au sélecteur de fichiers de la checklist documentaire dans Process et Compta.

## Vérifications distantes
- 188/188 tables publiques avec RLS activé ; aucune table publique sans RLS.
- Aucun droit d’accès effectif `anon` aux 212 fonctions `SECURITY DEFINER` recensées ; aucun droit `PUBLIC EXECUTE` ; aucun `search_path` manquant.
- 145 fonctions `SECURITY DEFINER` restent exécutables par `authenticated` : elles correspondent aux RPC métier et helpers encore utilisés par les politiques RLS. Elles restent à auditer fonction par fonction ; l’alerte linter ne prouve pas à elle seule une faille.
- Les 11 tables RLS sans policy sont sans privilège `anon` ou `authenticated` et accessibles uniquement à `service_role`.
- Aucune vue dans le schéma `public`.
- Les buckets Storage sont privés. Les buckets de checklist et de procédures n’avaient aucun fichier au moment du durcissement MIME.

## Point restant
- Supabase signale encore `auth_leaked_password_protection` désactivé. Ce réglage doit être activé dans le Dashboard Supabase, Authentication → Settings → Password Security.
- Les builds Vite n’ont pas été exécutés dans cet environnement.
