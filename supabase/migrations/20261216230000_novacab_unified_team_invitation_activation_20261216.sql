create or replace function public.novacab_admin_attach_invited_member(p_invitation_id uuid)
returns public.team
language plpgsql security definer
set search_path to 'pg_catalog','public','auth','pg_temp'
as $function$
declare
  v_actor public.team%rowtype;
  v_inv public.novacab_team_invitations%rowtype;
  v_auth_email text;
  v_invited_at timestamptz;
  v_created public.team%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentification requise.' using errcode='42501'; end if;
  select * into v_actor from public.team t
  where t.auth_user_id=auth.uid() and t.statut='actif' and t.role='admin'
  order by t.created_at limit 1;
  if not found or v_actor.portefeuille_id is null then
    raise exception 'Action réservée à l’Admin actif d’un portefeuille.' using errcode='42501';
  end if;
  select * into v_inv from public.novacab_team_invitations i
  where i.id=p_invitation_id for update;
  if not found or v_inv.status<>'pending' or v_inv.expires_at<=now() then
    raise exception 'Invitation introuvable, expirée ou déjà utilisée.' using errcode='42501';
  end if;
  if v_inv.invited_by_user_id<>auth.uid()
     or v_inv.invited_by_team_id<>v_actor.id::text
     or v_inv.portefeuille_id<>v_actor.portefeuille_id::text then
    raise exception 'Cette invitation ne relève pas de votre portefeuille.' using errcode='42501';
  end if;
  select lower(u.email),u.invited_at into v_auth_email,v_invited_at
  from auth.users u where u.id=v_inv.auth_user_id;
  if not found or v_auth_email<>lower(v_inv.email) or v_invited_at is null then
    raise exception 'Le compte Auth ne correspond pas à une invitation valide.' using errcode='42501';
  end if;
  if exists (select 1 from public.team t where t.auth_user_id=v_inv.auth_user_id or lower(t.email)=lower(v_inv.email)) then
    raise exception 'Ce compte est déjà rattaché à un membre NOVACAB.' using errcode='23505';
  end if;
  insert into public.team(id,nom,email,role,roles,statut,portefeuille_id,auth_user_id)
  values ('t-'||gen_random_uuid()::text,v_inv.nom,v_inv.email,v_inv.role,array[v_inv.role],'en_attente',v_inv.portefeuille_id,v_inv.auth_user_id)
  returning * into v_created;
  insert into public.process_platform_user_invitations(team_member_id,auth_user_id,portefeuille_id,email,invited_by,status)
  values(v_created.id,v_inv.auth_user_id,v_inv.portefeuille_id,v_inv.email,auth.uid(),'sent');
  insert into public.process_platform_audit_log(user_id,action,cible,detail)
  values(auth.uid(),'platform.user.invited',v_created.id,jsonb_build_object('email',v_inv.email,'portefeuille_id',v_inv.portefeuille_id,'role',v_inv.role,'source','cabinet_admin'));
  update public.novacab_team_invitations
  set status='consumed',consumed_at=now(),consumed_by=auth.uid()
  where id=v_inv.id;
  return v_created;
end;
$function$;

comment on function public.novacab_admin_attach_invited_member(uuid) is 'Rattache une invitation cabinet et inscrit atomiquement le parcours d activation commun.';
