-- Toutes les RPC d'écriture du Suivi Avis vérifient l'habilitation du logiciel.
alter function public.pilotage_upsert_tax_notice_work_item(uuid,text,text,text,text,text,integer,date,uuid) rename to pilotage_upsert_tax_notice_work_item_unchecked_legacy;
revoke all on function public.pilotage_upsert_tax_notice_work_item_unchecked_legacy(uuid,text,text,text,text,text,integer,date,uuid) from public,anon,authenticated;
create or replace function public.pilotage_upsert_tax_notice_work_item(p_action_id uuid,p_client_id text,p_siren text,p_title text,p_description text,p_status text,p_priority integer,p_due_date date,p_assigned_to uuid)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,auth,private,pg_temp as $function$
begin
 if auth.uid() is null or not private.novacab_has_software_access('suivi-avis') then raise exception 'Accès au logiciel NOVACAB Suivi Avis non autorisé.' using errcode='42501'; end if;
 return public.pilotage_upsert_tax_notice_work_item_unchecked_legacy(p_action_id,p_client_id,p_siren,p_title,p_description,p_status,p_priority,p_due_date,p_assigned_to);
end;$function$;
revoke all on function public.pilotage_upsert_tax_notice_work_item(uuid,text,text,text,text,text,integer,date,uuid) from public,anon;
grant execute on function public.pilotage_upsert_tax_notice_work_item(uuid,text,text,text,text,text,integer,date,uuid) to authenticated;

alter function public.pilotage_add_tax_notice_work_comment(uuid,text) rename to pilotage_add_tax_notice_work_comment_unchecked_legacy;
revoke all on function public.pilotage_add_tax_notice_work_comment_unchecked_legacy(uuid,text) from public,anon,authenticated;
create or replace function public.pilotage_add_tax_notice_work_comment(p_work_item_id uuid,p_body text)
returns uuid language plpgsql security definer set search_path=pg_catalog,public,auth,private,pg_temp as $function$
begin
 if auth.uid() is null or not private.novacab_has_software_access('suivi-avis') then raise exception 'Accès au logiciel NOVACAB Suivi Avis non autorisé.' using errcode='42501'; end if;
 return public.pilotage_add_tax_notice_work_comment_unchecked_legacy(p_work_item_id,p_body);
end;$function$;
revoke all on function public.pilotage_add_tax_notice_work_comment(uuid,text) from public,anon;
grant execute on function public.pilotage_add_tax_notice_work_comment(uuid,text) to authenticated;

alter function public.novacab_delete_tax_notice_import(uuid) rename to novacab_delete_tax_notice_import_unchecked_legacy;
revoke all on function public.novacab_delete_tax_notice_import_unchecked_legacy(uuid) from public,anon,authenticated;
create or replace function public.novacab_delete_tax_notice_import(p_import_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,auth,private,pg_temp as $function$
begin
 if auth.uid() is null or not private.novacab_has_software_access('suivi-avis') then raise exception 'Accès au logiciel NOVACAB Suivi Avis non autorisé.' using errcode='42501'; end if;
 return public.novacab_delete_tax_notice_import_unchecked_legacy(p_import_id);
end;$function$;
revoke all on function public.novacab_delete_tax_notice_import(uuid) from public,anon;
grant execute on function public.novacab_delete_tax_notice_import(uuid) to authenticated;
