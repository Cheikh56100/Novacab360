alter table public.novacab_cabinet_meetings add column if not exists category text not null default 'reunion_equipe';
alter table public.novacab_cabinet_meetings drop constraint if exists novacab_cabinet_meetings_category_check;
alter table public.novacab_cabinet_meetings add constraint novacab_cabinet_meetings_category_check check (category in ('reunion_equipe','production','fiscalite','juridique','social','organisation','autre'));
create index if not exists novacab_cabinet_meetings_category_date_idx on public.novacab_cabinet_meetings(portefeuille_id,category,meeting_date desc);
