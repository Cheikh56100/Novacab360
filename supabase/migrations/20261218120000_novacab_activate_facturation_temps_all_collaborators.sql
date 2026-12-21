-- NOVACAB — activation de NOVACAB Facturation et NOVACAB Temps pour tous les collaborateurs actifs.
-- Le slug historique "encaissement" est conservé pour ne casser ni les contrôles d'accès
-- ni les données déjà utilisées par l'application Facturation.

insert into public.novacab_platform_families (slug,label,description,icon,sort_order,is_active)
values
  ('gestion-financiere','Gestion financière','Devis, factures, règlements et encaissements.','wallet',20,true),
  ('organisation','Organisation du cabinet','Temps de travail, activités et suivi individuel.','clock',90,true)
on conflict (slug) do update
set label=excluded.label, description=excluded.description, icon=excluded.icon,
    is_active=true, updated_at=now();

insert into public.novacab_platform_software
  (slug,family_slug,label,description,icon,launch_path,lifecycle_status,sort_order,is_active)
values
  ('encaissement','gestion-financiere','NOVACAB Facturation',
   'Devis, factures, facturation récurrente, suivi des règlements et encaissements.',
   'receipt-text','/facturation/','available',10,true),
  ('novacab-temps','organisation','NOVACAB Temps',
   'Saisie individuelle des temps, suivi hebdomadaire, activités internes et absences.',
   'clock','/temps/','available',90,true)
on conflict (slug) do update
set family_slug=excluded.family_slug, label=excluded.label, description=excluded.description,
    icon=excluded.icon, launch_path=excluded.launch_path,
    lifecycle_status='available', is_active=true, updated_at=now();

-- Licence cabinet activée sur chaque cabinet disposant de collaborateurs actifs.
insert into public.novacab_cabinet_software_access
  (portefeuille_id,software_slug,is_enabled)
select distinct t.portefeuille_id, s.software_slug, true
from public.team t
join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active is true
cross join (values ('encaissement'),('novacab-temps')) as s(software_slug)
where t.portefeuille_id is not null
  and lower(coalesce(t.statut,'actif')) = 'actif'
on conflict (portefeuille_id,software_slug) do update
set is_enabled=true, updated_at=now();

-- Les comptes existants reçoivent explicitement les deux droits.
-- Les nouveaux collaborateurs d'un cabinet déjà licencié héritent du droit
-- par défaut (absence de dérogation individuelle = autorisé).
insert into public.novacab_team_software_access
  (team_id,software_slug,is_enabled)
select t.id, s.software_slug, true
from public.team t
join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active is true
cross join (values ('encaissement'),('novacab-temps')) as s(software_slug)
where lower(coalesce(t.statut,'actif')) = 'actif'
on conflict (team_id,software_slug) do update
set is_enabled=true, updated_at=now();
