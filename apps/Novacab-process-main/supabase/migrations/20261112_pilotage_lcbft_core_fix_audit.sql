-- Correctif LCB-FT phase 1 : l'événement CASE_CREATED était écrit par un trigger BEFORE INSERT.
-- La clé étrangère lcbft_case_events.case_id → lcbft_cases.id échouait donc (la ligne n'existait pas encore),
-- et l'ouverture d'un dossier LCB-FT était impossible. Création = AFTER INSERT ; mise à jour = BEFORE UPDATE.
-- Idempotent ; à exécuter après 20261111_pilotage_lcbft_core.sql.

create or replace function public.lcbft_case_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, after_data)
    values (new.id, new.portefeuille_id, auth.uid(), 'CASE_CREATED',
      jsonb_build_object('status',new.status,'risk_level',new.risk_level,'vigilance_level',new.vigilance_level));
    return new;
  end if;

  new.updated_at := now();
  insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, before_data, after_data)
  values (new.id, new.portefeuille_id, auth.uid(), 'CASE_UPDATED',
    jsonb_build_object('status',old.status,'risk_level',old.risk_level,'vigilance_level',old.vigilance_level,'observations',old.observations),
    jsonb_build_object('status',new.status,'risk_level',new.risk_level,'vigilance_level',new.vigilance_level,'observations',new.observations));
  return new;
end $$;

drop trigger if exists trg_lcbft_case_audit on public.lcbft_cases;
drop trigger if exists trg_lcbft_case_audit_ins on public.lcbft_cases;
drop trigger if exists trg_lcbft_case_audit_upd on public.lcbft_cases;
create trigger trg_lcbft_case_audit_ins after insert on public.lcbft_cases
  for each row execute function public.lcbft_case_audit();
create trigger trg_lcbft_case_audit_upd before update on public.lcbft_cases
  for each row execute function public.lcbft_case_audit();
