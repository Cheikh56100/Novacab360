alter table public.novacab_cabinet_meetings
  add column if not exists file_name text,
  add column if not exists storage_path text;

comment on column public.novacab_cabinet_meetings.file_name is 'Nom du compte rendu PDF déposé dans la bibliothèque privée du cabinet.';
comment on column public.novacab_cabinet_meetings.storage_path is 'Chemin du PDF dans le bucket privé novacab-cabinet-resources.';
