-- Empêche la réouverture d'un document émis et encadre les changements de statut.
create or replace function public.pilotage_guard_issued_document()
returns trigger language plpgsql as $$
declare v_transition_ok boolean := false;
begin
  if (to_jsonb(new)-'status'-'status_changed_at'-'updated_at'-'paid_amount')
     is distinct from
     (to_jsonb(old)-'status'-'status_changed_at'-'updated_at'-'paid_amount')
     and old.status <> 'draft' then
    raise exception 'Un document émis est immuable. Établissez un avoir ou un document correctif.';
  end if;

  if new.status is distinct from old.status then
    if new.status='draft' and old.status<>'draft' then
      raise exception 'Un document émis ne peut pas être remis en brouillon.';
    end if;
    if tg_table_name='pilotage_invoices' then
      v_transition_ok := case old.status
        when 'draft' then new.status in ('issued','cancelled')
        when 'issued' then new.status in ('sent','partially_paid','paid','overdue','cancelled','credited')
        when 'sent' then new.status in ('partially_paid','paid','overdue','cancelled','credited')
        when 'partially_paid' then new.status in ('paid','overdue','cancelled','credited')
        when 'overdue' then new.status in ('partially_paid','paid','cancelled','credited')
        when 'paid' then new.status='credited'
        else false
      end;
    else
      v_transition_ok := case old.status
        when 'draft' then new.status in ('issued','cancelled')
        when 'issued' then new.status in ('sent','accepted','rejected','expired','cancelled')
        when 'sent' then new.status in ('accepted','rejected','expired','cancelled')
        else false
      end;
    end if;
    if not v_transition_ok then raise exception 'Transition de statut non autorisée (% vers %).',old.status,new.status; end if;
    new.status_changed_at := now();
  end if;
  return new;
end $$;
