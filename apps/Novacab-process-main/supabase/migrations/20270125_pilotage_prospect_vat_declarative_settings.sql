-- Harmonise les paramètres déclaratifs de TVA des prospects et les transmet
-- au dossier client, sans les confondre avec le taux de TVA facturé.
begin;

alter table public.ldm_prospects
  add column if not exists vat_periodicity text,
  add column if not exists vat_due_day smallint;

grant insert (vat_periodicity, vat_due_day) on table public.ldm_prospects to authenticated;
grant update (vat_periodicity, vat_due_day) on table public.ldm_prospects to authenticated;

-- Convertit les anciennes valeurs de création vers le vocabulaire déclaratif
-- déjà utilisé dans la fiche client et le calendrier TVA.
update public.ldm_prospects
set vat_periodicity = coalesce(vat_periodicity,
      case
        when lower(coalesce(vat_regime,'')) like '%trimestriel%' then 'Trimestrielle'
        when lower(coalesce(vat_regime,'')) like '%mensuel%' then 'Mensuelle'
        when lower(coalesce(vat_regime,'')) like '%simplifi%' then 'Annuelle'
        when lower(coalesce(vat_regime,'')) like '%franchise%' or lower(coalesce(vat_regime,'')) like '%non applicable%' then 'Sans objet'
        when vat_regime = 'CA3' then 'Mensuelle'
        when vat_regime = 'CA12' then 'Annuelle'
        else null
      end),
    vat_due_day = coalesce(vat_due_day,
      case
        when lower(coalesce(vat_regime,'')) like '%trimestriel%' or lower(coalesce(vat_regime,'')) like '%mensuel%' or vat_regime = 'CA3' then 20
        when lower(coalesce(vat_regime,'')) like '%simplifi%' or vat_regime = 'CA12' then 3
        else null
      end),
    vat_regime = case
      when lower(coalesce(vat_regime,'')) like '%simplifi%' then 'CA12'
      when lower(coalesce(vat_regime,'')) like '%mensuel%' or lower(coalesce(vat_regime,'')) like '%trimestriel%' then 'CA3'
      when lower(coalesce(vat_regime,'')) like '%franchise%' then 'Franchise en base'
      else vat_regime
    end;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ldm_prospects_vat_due_day_range'
      and conrelid = 'public.ldm_prospects'::regclass
  ) then
    alter table public.ldm_prospects
      add constraint ldm_prospects_vat_due_day_range
      check (vat_due_day is null or vat_due_day between 1 and 31) not valid;
  end if;
end $$;
alter table public.ldm_prospects validate constraint ldm_prospects_vat_due_day_range;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ldm_prospects_vat_billing_rate_range'
      and conrelid = 'public.ldm_prospects'::regclass
  ) then
    alter table public.ldm_prospects
      add constraint ldm_prospects_vat_billing_rate_range
      check (vat_billing_rate between 0 and 100) not valid;
  end if;
end $$;
alter table public.ldm_prospects validate constraint ldm_prospects_vat_billing_rate_range;

create or replace function public.pilotage_sync_prospect_vat_settings_to_client()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.converted_client_id is not null then
    update public.clients c
       set data = coalesce(c.data, '{}'::jsonb) || jsonb_build_object(
         'tvaRegime', coalesce(new.vat_regime, ''),
         'tvaPeriodicite', coalesce(new.vat_periodicity, ''),
         'tvaExig', coalesce(new.vat_due_day::text, ''),
         'tauxTvaFacture', coalesce(new.vat_billing_rate, 20)
       )
     where c.id = new.converted_client_id
       and c.portefeuille_id = new.portefeuille_id;
  end if;
  return new;
end;
$$;

revoke all on function public.pilotage_sync_prospect_vat_settings_to_client() from public, anon;
drop trigger if exists pilotage_sync_prospect_vat_settings_to_client on public.ldm_prospects;
create trigger pilotage_sync_prospect_vat_settings_to_client
  after insert or update of vat_regime, vat_periodicity, vat_due_day, vat_billing_rate, converted_client_id
  on public.ldm_prospects
  for each row execute function public.pilotage_sync_prospect_vat_settings_to_client();

-- Normalise aussi les dossiers créés avant le parcours prospect, sans écraser
-- un taux facturé explicitement déjà enregistré.
update public.clients c
   set data = coalesce(c.data, '{}'::jsonb) || jsonb_build_object(
     'tvaRegime', case
       when lower(coalesce(c.data->>'tvaRegime','')) like '%simplifi%' then 'CA12'
       when lower(coalesce(c.data->>'tvaRegime','')) like '%mensuel%' or lower(coalesce(c.data->>'tvaRegime','')) like '%trimestriel%' then 'CA3'
       when lower(coalesce(c.data->>'tvaRegime','')) like '%franchise%' then 'Franchise en base'
       else coalesce(c.data->>'tvaRegime','')
     end,
     'tvaPeriodicite', coalesce(nullif(c.data->>'tvaPeriodicite',''), case
       when lower(coalesce(c.data->>'tvaRegime','')) like '%trimestriel%' then 'Trimestrielle'
       when lower(coalesce(c.data->>'tvaRegime','')) like '%mensuel%' then 'Mensuelle'
       when lower(coalesce(c.data->>'tvaRegime','')) like '%simplifi%' then 'Annuelle'
       when lower(coalesce(c.data->>'tvaRegime','')) like '%franchise%' or lower(coalesce(c.data->>'tvaRegime','')) like '%non applicable%' then 'Sans objet'
       else ''
     end),
     'tauxTvaFacture', case
       when coalesce(c.data->>'tauxTvaFacture','') ~ '^[0-9]+([.,][0-9]+)?$'
         and replace(c.data->>'tauxTvaFacture', ',', '.')::numeric between 0 and 100
         then replace(c.data->>'tauxTvaFacture', ',', '.')::numeric
       when lower(coalesce(c.data->>'tvaRegime','')) like '%franchise%' or lower(coalesce(c.data->>'tvaRegime','')) like '%non applicable%' then 0
       else 20
     end
   )
 where c.data ? 'tvaRegime';

-- Reprise des dossiers déjà convertis avant l'installation de cette migration.
update public.clients c
   set data = coalesce(c.data, '{}'::jsonb) || jsonb_build_object(
     'tvaRegime', coalesce(p.vat_regime, ''),
     'tvaPeriodicite', coalesce(p.vat_periodicity, ''),
     'tvaExig', coalesce(p.vat_due_day::text, ''),
     'tauxTvaFacture', coalesce(p.vat_billing_rate, 20)
   )
  from public.ldm_prospects p
 where p.converted_client_id = c.id
   and p.portefeuille_id = c.portefeuille_id;

notify pgrst, 'reload schema';
commit;
