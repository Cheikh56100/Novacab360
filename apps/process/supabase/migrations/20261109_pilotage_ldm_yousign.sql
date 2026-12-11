-- V0.6.2 : liaison technique Yousign v3. Les secrets restent dans Supabase Edge Functions.
alter table public.missions
  add column if not exists signature_provider_status text,
  add column if not exists signature_link text;

create or replace function public.ldm_yousign_mark_signed(p_mission uuid, p_provider_status text, p_signed_at timestamptz default now())
returns public.missions
language plpgsql security definer set search_path = public as $$
declare m public.missions;
begin
  select * into m from public.missions where id=p_mission and portefeuille_id=public.pilotage_my_portefeuille() for update;
  if not found then raise exception 'Mission introuvable' using errcode='42501'; end if;
  if m.status not in ('sent','viewed','signed') then raise exception 'La mission doit être envoyée avant la synchronisation de signature'; end if;
  update public.missions set signature_provider_status=p_provider_status,
    status=case when p_provider_status='done' then 'signed' else status end,
    signed_at=case when p_provider_status='done' then coalesce(signed_at,p_signed_at) else signed_at end
    where id=m.id returning * into m;
  if p_provider_status='done' and m.status='signed' then
    insert into public.mission_audit_logs(mission_id,user_id,action_type,comment)
    values(m.id,auth.uid(),'YOUSIGN_SIGNED','Signature confirmée par synchronisation Yousign.');
  end if;
  return m;
end $$;
revoke all on function public.ldm_yousign_mark_signed(uuid,text,timestamptz) from public;
grant execute on function public.ldm_yousign_mark_signed(uuid,text,timestamptz) to authenticated;
