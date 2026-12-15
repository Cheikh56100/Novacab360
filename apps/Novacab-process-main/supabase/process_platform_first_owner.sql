-- À exécuter manuellement dans Supabase SQL Editor après la migration additive.
-- Remplacer l'UUID ci-dessous par auth.users.id du propriétaire du logiciel.
-- Ne pas exécuter depuis l'application et ne pas utiliser l'UUID d'un membre au seul motif de son rôle.
insert into public.process_platform_owners (user_id, actif, created_by)
values ('00000000-0000-0000-0000-000000000000'::uuid, true, null)
on conflict (user_id) do update set actif = true;
