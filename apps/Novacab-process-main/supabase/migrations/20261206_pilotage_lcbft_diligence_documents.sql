-- Suivi explicite du cycle de vie des pièces justificatives liées aux diligences.
alter table public.lcbft_diligences
  add column if not exists document_status text not null default 'not_required',
  add column if not exists document_checked_at timestamptz,
  add column if not exists document_checked_by_user_id uuid;

update public.lcbft_diligences
set document_status = case when document_id is not null then 'received' else 'not_required' end
where document_status = 'not_required' and document_id is not null;

alter table public.lcbft_diligences
  drop constraint if exists lcbft_diligences_document_status_check,
  add constraint lcbft_diligences_document_status_check
    check (document_status in ('not_required','expected','received','verified','rejected')),
  drop constraint if exists lcbft_diligences_document_link_check,
  add constraint lcbft_diligences_document_link_check
    check (document_status not in ('received','verified') or document_id is not null);

create or replace function public.lcbft_diligence_document_review_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.document_status = 'verified' then
    if new.document_id is null then
      raise exception 'Un justificatif doit être associé avant validation';
    end if;
    if tg_op = 'INSERT' then
      new.document_checked_at := now();
      new.document_checked_by_user_id := auth.uid();
    elsif old.document_status is distinct from 'verified' or old.document_id is distinct from new.document_id then
      new.document_checked_at := now();
      new.document_checked_by_user_id := auth.uid();
    end if;
  else
    new.document_checked_at := null;
    new.document_checked_by_user_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists lcbft_diligence_document_review_stamp_trigger on public.lcbft_diligences;
create trigger lcbft_diligence_document_review_stamp_trigger
before insert or update on public.lcbft_diligences
for each row execute function public.lcbft_diligence_document_review_stamp();
revoke all on function public.lcbft_diligence_document_review_stamp() from public, anon;
