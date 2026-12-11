-- NOVACAB 360 — Suivi Avis phase 5 : suivi opérationnel, affectations et commentaires.
-- Les écritures sont exclusivement réalisées par RPC SECURITY DEFINER après contrôle du dossier.

CREATE TABLE IF NOT EXISTS public.novacab_tax_notice_work_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL REFERENCES public.portefeuilles(id) ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  siren text NOT NULL CHECK (siren ~ '^[0-9]{9}$'),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 240),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 5000),
  status text NOT NULL DEFAULT 'a_traiter' CHECK (status IN ('a_traiter','en_cours','en_attente','terminee')),
  priority smallint NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 10),
  due_date date,
  assigned_to uuid,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.novacab_tax_notice_work_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_item_id uuid NOT NULL REFERENCES public.novacab_tax_notice_work_items(id) ON DELETE CASCADE,
  portefeuille_id text NOT NULL REFERENCES public.portefeuilles(id) ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS novacab_tax_notice_work_items_client_idx
  ON public.novacab_tax_notice_work_items(portefeuille_id, client_id, siren, updated_at DESC);
CREATE INDEX IF NOT EXISTS novacab_tax_notice_work_items_assignee_idx
  ON public.novacab_tax_notice_work_items(portefeuille_id, assigned_to, status);
CREATE INDEX IF NOT EXISTS novacab_tax_notice_work_comments_item_idx
  ON public.novacab_tax_notice_work_comments(work_item_id, created_at);

ALTER TABLE public.novacab_tax_notice_work_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.novacab_tax_notice_work_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS novacab_tax_notice_work_items_select_scope ON public.novacab_tax_notice_work_items;
CREATE POLICY novacab_tax_notice_work_items_select_scope
ON public.novacab_tax_notice_work_items FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    portefeuille_id = public.current_portefeuille_id()
    AND public.is_current_user_active()
    AND EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = novacab_tax_notice_work_items.client_id
        AND c.portefeuille_id = novacab_tax_notice_work_items.portefeuille_id
        AND public.pilotage_can_access_client_data(c.portefeuille_id, c.data)
    )
  )
);

DROP POLICY IF EXISTS novacab_tax_notice_work_comments_select_scope ON public.novacab_tax_notice_work_comments;
CREATE POLICY novacab_tax_notice_work_comments_select_scope
ON public.novacab_tax_notice_work_comments FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    portefeuille_id = public.current_portefeuille_id()
    AND public.is_current_user_active()
    AND EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = novacab_tax_notice_work_comments.client_id
        AND c.portefeuille_id = novacab_tax_notice_work_comments.portefeuille_id
        AND public.pilotage_can_access_client_data(c.portefeuille_id, c.data)
    )
  )
);

REVOKE ALL ON public.novacab_tax_notice_work_items, public.novacab_tax_notice_work_comments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.novacab_tax_notice_work_items, public.novacab_tax_notice_work_comments TO authenticated;

CREATE OR REPLACE FUNCTION public.pilotage_upsert_tax_notice_work_item(
  p_action_id uuid,
  p_client_id text,
  p_siren text,
  p_title text,
  p_description text DEFAULT '',
  p_status text DEFAULT 'a_traiter',
  p_priority integer DEFAULT 3,
  p_due_date date DEFAULT NULL,
  p_assigned_to uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public','auth','pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_portfolio text := public.current_portefeuille_id();
  v_client public.clients%ROWTYPE;
  v_item_id uuid;
  v_old_assignee uuid;
  v_old_client_id text;
  v_old_siren text;
BEGIN
  IF v_user IS NULL OR NOT public.is_current_user_active() THEN
    RAISE EXCEPTION 'Session NOVACAB active requise.' USING ERRCODE='42501';
  END IF;
  IF v_portfolio IS NULL THEN RAISE EXCEPTION 'Aucun portefeuille actif.' USING ERRCODE='42501'; END IF;
  IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 2 AND 240 THEN
    RAISE EXCEPTION 'Le titre doit contenir entre 2 et 240 caractères.' USING ERRCODE='22023';
  END IF;
  IF coalesce(p_description,'') <> '' AND length(p_description) > 5000 THEN
    RAISE EXCEPTION 'Description trop longue.' USING ERRCODE='22023';
  END IF;
  IF p_status NOT IN ('a_traiter','en_cours','en_attente','terminee') OR p_priority NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'Statut ou priorité invalide.' USING ERRCODE='22023';
  END IF;

  IF p_client_id IS NULL OR p_siren !~ '^[0-9]{9}$' OR NOT EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_records r
    WHERE r.portefeuille_id=v_portfolio AND r.client_id=p_client_id AND r.siren=p_siren
  ) THEN
    RAISE EXCEPTION 'Dossier fiscal rapproché introuvable.' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_client FROM public.clients WHERE id=p_client_id AND portefeuille_id=v_portfolio;
  IF v_client.id IS NULL OR NOT public.pilotage_can_access_client_data(v_portfolio,v_client.data) THEN
    RAISE EXCEPTION 'Accès au dossier refusé.' USING ERRCODE='42501';
  END IF;
  IF p_action_id IS NOT NULL THEN
    SELECT id,assigned_to,client_id,siren INTO v_item_id,v_old_assignee,v_old_client_id,v_old_siren
    FROM public.novacab_tax_notice_work_items WHERE id=p_action_id AND portefeuille_id=v_portfolio;
    IF v_item_id IS NULL THEN RAISE EXCEPTION 'Action introuvable.' USING ERRCODE='P0002'; END IF;
    IF p_client_id IS DISTINCT FROM v_old_client_id OR p_siren IS DISTINCT FROM v_old_siren THEN
      RAISE EXCEPTION 'Une action ne peut pas être déplacée vers un autre dossier.' USING ERRCODE='42501';
    END IF;
  END IF;
  IF p_assigned_to IS NOT NULL AND (p_action_id IS NULL OR p_assigned_to IS DISTINCT FROM v_old_assignee) THEN
    IF NOT public.current_user_full_dossier_scope() THEN
      RAISE EXCEPTION 'Seul un profil habilité à gérer le portefeuille peut affecter une action.' USING ERRCODE='42501';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.team t WHERE t.auth_user_id=p_assigned_to AND t.portefeuille_id=v_portfolio AND lower(coalesce(t.statut,'actif'))='actif') THEN
      RAISE EXCEPTION 'Le collaborateur affecté doit être actif dans ce portefeuille.' USING ERRCODE='22023';
    END IF;
  END IF;

  IF p_action_id IS NULL THEN
    INSERT INTO public.novacab_tax_notice_work_items(
      portefeuille_id,client_id,siren,title,description,status,priority,due_date,assigned_to,created_by,updated_by
    ) VALUES (
      v_portfolio,p_client_id,p_siren,btrim(p_title),coalesce(p_description,''),p_status,p_priority,p_due_date,p_assigned_to,v_user,v_user
    ) RETURNING id INTO v_item_id;
  ELSE
    UPDATE public.novacab_tax_notice_work_items
    SET title=btrim(p_title),
        description=coalesce(p_description,''),status=p_status,priority=p_priority,due_date=p_due_date,
        assigned_to=CASE WHEN public.current_user_full_dossier_scope() THEN p_assigned_to ELSE assigned_to END,
        updated_by=v_user,updated_at=now()
    WHERE id=p_action_id AND portefeuille_id=v_portfolio
    RETURNING id INTO v_item_id;
    IF v_item_id IS NULL THEN RAISE EXCEPTION 'Action introuvable.' USING ERRCODE='P0002'; END IF;
  END IF;
  RETURN v_item_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pilotage_add_tax_notice_work_comment(
  p_work_item_id uuid,
  p_body text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public','auth','pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_portfolio text := public.current_portefeuille_id();
  v_item public.novacab_tax_notice_work_items%ROWTYPE;
  v_client public.clients%ROWTYPE;
  v_comment_id uuid;
BEGIN
  IF v_user IS NULL OR NOT public.is_current_user_active() THEN RAISE EXCEPTION 'Session NOVACAB active requise.' USING ERRCODE='42501'; END IF;
  IF p_body IS NULL OR length(btrim(p_body)) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'Commentaire vide ou trop long.' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_item FROM public.novacab_tax_notice_work_items WHERE id=p_work_item_id AND portefeuille_id=v_portfolio;
  IF v_item.id IS NULL THEN RAISE EXCEPTION 'Action introuvable.' USING ERRCODE='P0002'; END IF;
  SELECT * INTO v_client FROM public.clients WHERE id=v_item.client_id AND portefeuille_id=v_portfolio;
  IF v_client.id IS NULL OR NOT public.pilotage_can_access_client_data(v_portfolio,v_client.data) THEN RAISE EXCEPTION 'Accès au dossier refusé.' USING ERRCODE='42501'; END IF;
  INSERT INTO public.novacab_tax_notice_work_comments(work_item_id,portefeuille_id,client_id,body,created_by)
  VALUES(p_work_item_id,v_portfolio,v_item.client_id,btrim(p_body),v_user) RETURNING id INTO v_comment_id;
  RETURN v_comment_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.pilotage_upsert_tax_notice_work_item(uuid,text,text,text,text,text,integer,date,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.pilotage_add_tax_notice_work_comment(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_upsert_tax_notice_work_item(uuid,text,text,text,text,text,integer,date,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_add_tax_notice_work_comment(uuid,text) TO authenticated;

COMMENT ON TABLE public.novacab_tax_notice_work_items IS 'Actions de traitement Suivi Avis : statut, priorité, échéance et affectation. Données rattachées durablement au dossier client et au SIREN, indépendamment des instantanés d’import.';
COMMENT ON TABLE public.novacab_tax_notice_work_comments IS 'Commentaires horodatés des actions Suivi Avis. Ajout uniquement via RPC sécurisée.';
COMMENT ON FUNCTION public.pilotage_upsert_tax_notice_work_item(uuid,text,text,text,text,text,integer,date,uuid) IS 'Crée ou met à jour une action Suivi Avis après contrôle du portefeuille et du droit d’accès au dossier. Affectation réservée aux profils portefeuille.';
COMMENT ON FUNCTION public.pilotage_add_tax_notice_work_comment(uuid,text) IS 'Ajoute un commentaire à une action Suivi Avis après contrôle du droit d’accès au dossier.';
