-- AGE / AGO : clôture uniquement après archivage du PV, transmission collaborateur et validation globale.
begin;

create or replace function public.pilotage_guard_ago_double_validation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_manager boolean;
  v_submission jsonb;
  v_validation jsonb;
  v_workflow jsonb;
begin
  v_manager := public.process_is_admin(new.portefeuille_id::text);
  v_submission := coalesce(new.record->'collaboratorSubmission', '{}'::jsonb);
  v_validation := coalesce(new.record->'adminValidation', '{}'::jsonb);
  v_workflow := coalesce(new.record->'workflow', '{}'::jsonb);

  if not v_manager then
    if (TG_OP = 'INSERT' and v_validation->>'status' = 'validated')
       or (TG_OP = 'UPDATE' and coalesce(new.record->'adminValidation', 'null'::jsonb)
       is distinct from coalesce(old.record->'adminValidation', 'null'::jsonb)) then
      raise exception 'Seule l’administration peut valider la clôture AGE / AGO';
    end if;

    if v_submission->>'status' = 'submitted' and (TG_OP = 'INSERT' or coalesce(new.record->'collaboratorSubmission', 'null'::jsonb)
       is distinct from coalesce(old.record->'collaboratorSubmission', 'null'::jsonb)) then
      if v_submission->>'submittedBy' <> auth.uid()::text
         or coalesce(v_workflow->>'pv_archive','false') <> 'true'
         or coalesce(new.record->>'agoStatut','') <> 'tenue' then
        raise exception 'Le collaborateur doit archiver le PV et tenir l’AGO avant transmission';
      end if;
    end if;
  elsif v_validation->>'status' = 'validated' and (TG_OP = 'INSERT' or coalesce(new.record->'adminValidation', 'null'::jsonb)
      is distinct from coalesce(old.record->'adminValidation', 'null'::jsonb)) then
    if v_submission->>'status' <> 'submitted'
       or coalesce(v_workflow->>'pv_archive','false') <> 'true'
       or coalesce(new.record->>'agoStatut','') <> 'tenue'
       or v_validation->>'validatedBy' <> auth.uid()::text then
      raise exception 'Validation impossible : PV archivé et transmission du collaborateur requis';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.pilotage_guard_ago_double_validation() from public, anon;

drop trigger if exists pilotage_ago_double_validation_guard on public.pilotage_ago_records;
create trigger pilotage_ago_double_validation_guard
before insert or update on public.pilotage_ago_records
for each row execute function public.pilotage_guard_ago_double_validation();

commit;
