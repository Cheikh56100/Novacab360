-- Aligne les destinataires des notifications sur les habilitations du cockpit.
-- Les utilisateurs doivent être actifs et appartenir au même portefeuille.
create or replace function public.process_notify_admin_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_title text;
  v_message text;
  v_changed text[] := '{}'::text[];
begin
  if tg_op = 'INSERT' then
    v_title := 'Nouvelle demande administrative';
    v_message := coalesce(new.title, 'Demande') || ' — ' || left(coalesce(new.description, ''), 220);

    insert into public.process_admin_notifications(portefeuille_id, user_id, request_id, event_type, title, message)
    select new.portefeuille_id, t.auth_user_id, new.id, 'request.created', v_title, v_message
    from public.team t
    where t.portefeuille_id::text = new.portefeuille_id
      and t.auth_user_id is not null
      and t.auth_user_id <> new.created_by
      and lower(trim(coalesce(t.statut, 'actif'))) = 'actif'
      and (
        lower(regexp_replace(trim(coalesce(t.role::text, '')), '[[:space:]-]+', '_', 'g'))
          in ('admin', 'super_admin', 'expert', 'direction', 'directeur', 'associe', 'associé')
        or exists (
          select 1
          from jsonb_array_elements_text(
            case
              when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles)
              else '[]'::jsonb
            end
          ) r(role_name)
          where lower(regexp_replace(trim(r.role_name), '[[:space:]-]+', '_', 'g'))
            in ('admin', 'super_admin', 'expert', 'direction', 'directeur', 'associe', 'associé')
        )
      );
    return new;
  end if;

  if old.status is distinct from new.status then v_changed := array_append(v_changed, 'statut'); end if;
  if old.assigned_to is distinct from new.assigned_to then v_changed := array_append(v_changed, 'responsable'); end if;
  if old.due_at is distinct from new.due_at then v_changed := array_append(v_changed, 'échéance'); end if;
  if old.checklist is distinct from new.checklist then v_changed := array_append(v_changed, 'plan d’action'); end if;
  if old.close_note is distinct from new.close_note then v_changed := array_append(v_changed, 'compte rendu'); end if;

  if cardinality(v_changed) > 0 and new.created_by is not null then
    v_title := case
      when new.status in ('termine', 'termine_avec_reserves') then 'Demande administrative clôturée'
      when old.status is distinct from new.status then 'Statut de votre demande mis à jour'
      else 'Votre demande administrative a été actualisée'
    end;
    v_message := coalesce(new.title, 'Demande')
      || ' — éléments modifiés : ' || array_to_string(v_changed, ', ')
      || ' — statut : ' || coalesce(new.status, 'inconnu')
      || case when coalesce(new.close_note, '') <> '' and old.close_note is distinct from new.close_note
         then '. ' || left(new.close_note, 220) else '' end;

    insert into public.process_admin_notifications(portefeuille_id, user_id, request_id, event_type, title, message)
    values (new.portefeuille_id, new.created_by, new.id, 'request.updated', v_title, left(v_message, 1000));
  end if;

  return new;
end;
$$;
revoke all on function public.process_notify_admin_request() from public, anon, authenticated;
