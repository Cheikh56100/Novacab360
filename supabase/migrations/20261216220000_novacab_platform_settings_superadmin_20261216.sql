create table if not exists public.novacab_platform_settings (
  setting_key text primary key check (setting_key ~ '^[a-z][a-z0-9_.-]{1,95}$'),
  setting_value jsonb not null default '{}'::jsonb,
  description text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.novacab_platform_settings enable row level security;
drop policy if exists novacab_platform_settings_super_admin on public.novacab_platform_settings;
create policy novacab_platform_settings_super_admin on public.novacab_platform_settings
for all to authenticated using (private.novacab_is_super_admin()) with check (private.novacab_is_super_admin());
grant select, insert, update, delete on public.novacab_platform_settings to authenticated;
