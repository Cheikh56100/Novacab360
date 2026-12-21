-- Les imports Suivi Avis doivent aussi respecter l'habilitation du logiciel,
-- y compris lorsque la RPC SECURITY DEFINER est appelée directement.
alter function public.pilotage_import_tax_notices(jsonb,text)
  rename to pilotage_import_tax_notices_unchecked_legacy;
revoke all on function public.pilotage_import_tax_notices_unchecked_legacy(jsonb,text)
  from public, anon, authenticated;

create or replace function public.pilotage_import_tax_notices(p_payload jsonb,p_fingerprint text)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, auth, private, pg_temp
as $function$
begin
  if auth.uid() is null or not private.novacab_has_software_access('suivi-avis') then
    raise exception 'Accès au logiciel NOVACAB Suivi Avis non autorisé.' using errcode = '42501';
  end if;
  return public.pilotage_import_tax_notices_unchecked_legacy(p_payload,p_fingerprint);
end;
$function$;
revoke all on function public.pilotage_import_tax_notices(jsonb,text) from public, anon;
grant execute on function public.pilotage_import_tax_notices(jsonb,text) to authenticated;
