-- Novacab Process — protège l'intégrité des validations de temps côté serveur.
-- L'identité du valideur et l'horodatage ne peuvent plus être fournis par le navigateur.
-- Une saisie validée devient immuable ; une correction devra passer par un nouveau workflow.
begin;

create or replace function public.process_guard_client_time_entry_workflow()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_can_manage boolean;
begin
  v_can_manage := public.process_can_manage_collaborator_costs(new.portefeuille_id);

  if tg_op = 'INSERT' then
    if new.created_by is distinct from auth.uid() then
      raise exception 'Auteur de la saisie invalide.' using errcode = '42501';
    end if;
    if new.status not in ('draft','submitted') then
      raise exception 'Une nouvelle saisie doit être un brouillon ou être soumise.' using errcode = '23514';
    end if;
    if new.validated_by is not null or new.validated_at is not null then
      raise exception 'Une nouvelle saisie ne peut pas être déjà validée.' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.team t
      where t.id::text = new.team_member_id
        and t.auth_user_id = auth.uid()
        and t.portefeuille_id::text = new.portefeuille_id
        and lower(coalesce(nullif(trim(t.statut),''),'actif')) = 'actif'
    ) then
      raise exception 'La saisie doit être rattachée au membre actif connecté.' using errcode = '42501';
    end if;
    new.updated_at := now();
    return new;
  end if;

  if old.status = 'validated' then
    raise exception 'Une saisie validée est verrouillée. Utilisez une procédure de correction dédiée.' using errcode = '55000';
  end if;

  if new.portefeuille_id is distinct from old.portefeuille_id
     or new.client_id is distinct from old.client_id
     or new.team_member_id is distinct from old.team_member_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Le portefeuille, le dossier, le collaborateur et l’auteur d’une saisie ne peuvent pas être modifiés.' using errcode = '42501';
  end if;

  if new.status = 'validated' then
    if old.status <> 'submitted' or not v_can_manage then
      raise exception 'Seule la direction habilitée peut valider une saisie transmise.' using errcode = '42501';
    end if;
    new.validated_by := auth.uid();
    new.validated_at := now();
    new.rejection_reason := '';
  elsif new.status = 'rejected' and old.status = 'submitted' then
    if not v_can_manage then
      raise exception 'Seule la direction habilitée peut rejeter une saisie transmise.' using errcode = '42501';
    end if;
    if length(btrim(coalesce(new.rejection_reason,''))) = 0 then
      raise exception 'Le motif du rejet est obligatoire.' using errcode = '22023';
    end if;
    new.validated_by := null;
    new.validated_at := null;
  else
    if new.status not in ('draft','submitted','rejected') then
      raise exception 'Transition de statut de saisie invalide.' using errcode = '23514';
    end if;
    if old.status = 'submitted' and new.status <> 'submitted' then
      raise exception 'Une saisie transmise doit être validée ou rejetée par la direction.' using errcode = '42501';
    end if;
    if not v_can_manage and old.created_by is distinct from auth.uid() then
      raise exception 'Modification réservée à l’auteur ou à la direction habilitée.' using errcode = '42501';
    end if;
    new.validated_by := null;
    new.validated_at := null;
  end if;

  new.updated_at := now();
  return new;
end;
$function$;

revoke all on function public.process_guard_client_time_entry_workflow() from public, anon, authenticated;
drop trigger if exists process_guard_client_time_entry_workflow on public.process_client_time_entries;
create trigger process_guard_client_time_entry_workflow
before insert or update on public.process_client_time_entries
for each row execute function public.process_guard_client_time_entry_workflow();

notify pgrst, 'reload schema';
commit;
