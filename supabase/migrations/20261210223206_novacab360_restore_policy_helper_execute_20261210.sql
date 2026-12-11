-- NOVACAB 360 — Le helper est utilisé par des policies RLS de clients et legal_requests.
-- Il doit rester exécutable par authenticated pour que ces policies puissent s'évaluer.
GRANT EXECUTE ON FUNCTION public._novacab_active_cabinet_member(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public._novacab_active_cabinet_member(text) FROM PUBLIC, anon;
