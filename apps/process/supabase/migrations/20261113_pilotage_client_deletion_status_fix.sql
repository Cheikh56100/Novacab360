-- Novacab Process v0.6.69
-- Rend la suppression définitive reproductible : le statut `deleted` utilisé
-- par pilotage_delete_client_permanently doit être autorisé par la contrainte.
-- Cette migration peut aussi être appliquée si la contrainte a déjà été corrigée manuellement.

begin;

alter table public.ldm_prospects
  drop constraint if exists ldm_prospects_opening_status_check;

alter table public.ldm_prospects
  add constraint ldm_prospects_opening_status_check
  check (opening_status in ('not_requested', 'pending', 'rejected', 'created', 'deleted'));

commit;
