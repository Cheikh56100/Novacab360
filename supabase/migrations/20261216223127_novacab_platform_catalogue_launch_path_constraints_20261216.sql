-- Le catalogue n'accepte que des routes relatives internes.
alter table public.novacab_platform_software
  add constraint novacab_platform_software_launch_path_internal_check
  check (launch_path is null or (left(launch_path,1)='/' and left(launch_path,2)<>'//')) not valid;
alter table public.novacab_platform_software
  validate constraint novacab_platform_software_launch_path_internal_check;

alter table public.novacab_platform_software
  add constraint novacab_platform_software_available_requires_path_check
  check (lifecycle_status <> 'available' or nullif(btrim(launch_path),'') is not null) not valid;
alter table public.novacab_platform_software
  validate constraint novacab_platform_software_available_requires_path_check;
