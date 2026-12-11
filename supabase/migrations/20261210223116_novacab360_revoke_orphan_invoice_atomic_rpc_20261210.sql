-- NOVACAB 360 — RPC legacy orpheline : le module référencé n'existe plus dans public.
-- La fonction n'a aucun appelant SQL dépendant et échoue sur public.invoices manquante.
-- On retire l'exécution côté client ; service_role reste autorisé pour compatibilité administrative.
REVOKE ALL ON FUNCTION public.create_invoice_atomic(
  uuid,text,date,text,text,boolean,text,numeric,numeric,numeric,uuid,jsonb,jsonb
) FROM PUBLIC, anon, authenticated;
