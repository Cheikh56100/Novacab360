-- NOVACAB 360 — Première restriction de l'exécution directe du helper de périmètre.
-- Le helper est ensuite réautorisé à authenticated pour son usage dans les policies RLS.
REVOKE ALL ON FUNCTION public._novacab_active_cabinet_member(text) FROM PUBLIC, anon, authenticated;
