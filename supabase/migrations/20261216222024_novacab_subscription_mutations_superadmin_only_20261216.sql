-- Les cabinets peuvent consulter leur abonnement, mais seul le Super Admin
-- peut modifier son statut ou les informations de souscription.
drop policy if exists novacab_all_cabinet_cabinet_subscriptions on public.cabinet_subscriptions;
drop policy if exists novacab_cabinet_subscriptions_read on public.cabinet_subscriptions;
drop policy if exists novacab_cabinet_subscriptions_insert_super_admin on public.cabinet_subscriptions;
drop policy if exists novacab_cabinet_subscriptions_update_super_admin on public.cabinet_subscriptions;
drop policy if exists novacab_cabinet_subscriptions_delete_super_admin on public.cabinet_subscriptions;

create policy novacab_cabinet_subscriptions_read
on public.cabinet_subscriptions
for select to authenticated
using (is_super_admin() or portefeuille_id = current_portefeuille_id());

create policy novacab_cabinet_subscriptions_insert_super_admin
on public.cabinet_subscriptions
for insert to authenticated
with check (is_super_admin());

create policy novacab_cabinet_subscriptions_update_super_admin
on public.cabinet_subscriptions
for update to authenticated
using (is_super_admin())
with check (is_super_admin());

create policy novacab_cabinet_subscriptions_delete_super_admin
on public.cabinet_subscriptions
for delete to authenticated
using (is_super_admin());
