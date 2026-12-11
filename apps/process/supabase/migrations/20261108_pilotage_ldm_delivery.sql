-- Novacab Process v0.6.1 — traçabilité de l'envoi et de la signature.
-- Cette migration n'intègre pas de prestataire de signature électronique : elle enregistre
-- les opérations effectuées par le cabinet dans son outil de messagerie / signature.
alter table public.missions
  add column if not exists sent_at timestamptz,
  add column if not exists signed_at timestamptz,
  add column if not exists recipient_email text,
  add column if not exists signature_reference text,
  add column if not exists signed_document_path text;

create or replace function public.ldm_delivery_transition(
  p_mission uuid,
  p_action text,
  p_comment text default null,
  p_recipient_email text default null,
  p_signature_reference text default null,
  p_signed_document_path text default null
) returns public.missions
language plpgsql security definer set search_path = public as $$
declare
  m public.missions;
  v_new text;
  v_log text;
begin
  select * into m from public.missions
   where id = p_mission and portefeuille_id = public.pilotage_my_portefeuille()
   for update;
  if not found then
    raise exception 'Mission introuvable' using errcode = '42501';
  end if;

  if p_action = 'send' then
    if m.status <> 'approved' then
      raise exception 'Seule une lettre validée peut être envoyée';
    end if;
    if coalesce(trim(p_recipient_email), '') !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$' then
      raise exception 'Une adresse e-mail destinataire valide est obligatoire';
    end if;
    v_new := 'sent';
    v_log := 'SENT_TO_CLIENT';
  elsif p_action = 'sign' then
    if m.status not in ('sent','viewed') then
      raise exception 'La lettre doit être envoyée avant de confirmer sa signature';
    end if;
    v_new := 'signed';
    v_log := 'SIGNED';
  else
    raise exception 'Action de suivi inconnue : %', p_action;
  end if;

  perform set_config('pilotage.transition', 'on', true);
  update public.missions set
    status = v_new,
    sent_at = case when p_action = 'send' then now() else sent_at end,
    recipient_email = case when p_action = 'send' then lower(trim(p_recipient_email)) else recipient_email end,
    signed_at = case when p_action = 'sign' then now() else signed_at end,
    signature_reference = case when p_action = 'sign' then nullif(trim(p_signature_reference),'') else signature_reference end,
    signed_document_path = case when p_action = 'sign' then nullif(trim(p_signed_document_path),'') else signed_document_path end
  where id = m.id returning * into m;

  insert into public.mission_audit_logs(mission_id, user_id, action_type, comment)
  values (m.id, auth.uid(), v_log, coalesce(p_comment, case when p_action='send' then 'Envoi externe enregistré' else 'Signature reçue' end));
  return m;
end $$;

revoke all on function public.ldm_delivery_transition(uuid,text,text,text,text,text) from public;
grant execute on function public.ldm_delivery_transition(uuid,text,text,text,text,text) to authenticated;
