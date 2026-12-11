-- Contrôles en lecture seule du modèle de prestations budgétaires NOVACAB 360.
-- À exécuter après déploiement ou réconciliation ; aucune donnée n'est modifiée.

-- 1) Présence des tables, RLS et colonnes.
SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('process_client_budget_services', 'process_client_budget_service_events')
ORDER BY c.relname;

-- 2) Index garantissant une seule version ouverte par prestation.
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'process_client_budget_services'
ORDER BY indexname;

-- 3) Privilèges de table : authenticated en lecture seule, anon sans lecture.
SELECT c.relname,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') AS authenticated_insert,
       has_table_privilege('authenticated', c.oid, 'UPDATE') AS authenticated_update,
       has_table_privilege('authenticated', c.oid, 'DELETE') AS authenticated_delete,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_select
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('process_client_budget_services', 'process_client_budget_service_events')
ORDER BY c.relname;

-- 4) ACL et configuration de sécurité des RPC.
SELECT p.proname, p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute,
       has_function_privilege('public', p.oid, 'EXECUTE') AS public_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('process_set_client_budget_service', 'process_client_budget_service_annual')
ORDER BY p.proname;

-- 5) Qualité des données : rattachement, doublons actifs, périodes incohérentes et chevauchements.
SELECT
  (SELECT count(*) FROM public.process_client_budget_services) AS services_total,
  (SELECT count(*) FROM public.process_client_budget_service_events) AS events_total,
  (SELECT count(*) FROM public.process_client_budget_services s
   LEFT JOIN public.clients c ON c.id::text = s.client_id AND c.portefeuille_id::text = s.portefeuille_id
   WHERE c.id IS NULL) AS services_without_client,
  (SELECT count(*) FROM (
     SELECT portefeuille_id, client_id, service_code
     FROM public.process_client_budget_services WHERE effective_to IS NULL
     GROUP BY 1,2,3 HAVING count(*) > 1
   ) d) AS duplicate_active_services,
  (SELECT count(*) FROM public.process_client_budget_services
   WHERE NOT ((service_code IN ('comptabilite','box','paie') AND billing_frequency = 'monthly')
          OR (service_code IN ('bilan','ag_ago') AND billing_frequency = 'annual'))
  ) AS invalid_frequency_service_pairs,
  (SELECT count(*) FROM public.process_client_budget_services
   WHERE effective_to IS NOT NULL AND effective_to < effective_from) AS invalid_effective_ranges,
  (SELECT count(*) FROM public.process_client_budget_services a
   JOIN public.process_client_budget_services b
     ON a.portefeuille_id = b.portefeuille_id
    AND a.client_id = b.client_id
    AND a.service_code = b.service_code
    AND a.id < b.id
    AND daterange(a.effective_from, coalesce(a.effective_to, 'infinity'::date), '[]')
        && daterange(b.effective_from, coalesce(b.effective_to, 'infinity'::date), '[]')) AS overlapping_history_pairs;
