-- NOVACAB 360 — Fermer les RPC internes non destinées à l'appel direct navigateur.
-- Les appels imbriqués depuis des fonctions SECURITY DEFINER propriétaires restent possibles.
REVOKE ALL ON FUNCTION public.audit_product_event(text,text,text,text,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._novacab_social_allowed(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._novacab_tva_category_manage_allowed(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._novacab_tva_category_portfolio_allowed(text) FROM PUBLIC, anon, authenticated;
