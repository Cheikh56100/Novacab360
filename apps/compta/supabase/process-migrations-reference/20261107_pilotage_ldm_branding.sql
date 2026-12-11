-- Identité visuelle configurable par cabinet. Les documents déjà émis restent figés
-- grâce au snapshot du cabinet enregistré sur chaque mission.
alter table public.ldm_settings
  add column if not exists brand_config jsonb not null default '{"primaryColor":"#234B70","showLogo":true,"footerMode":"full","logoDataUrl":""}'::jsonb;
-- Les champs complémentaires sont facultatifs et permettent de produire un pied de page propre à chaque cabinet.
update public.ldm_settings
set brand_config = brand_config || '{"cabinetName":"","cabinetAddress":"","cabinetPhone":"","cabinetEmail":"","legalMentions":""}'::jsonb;
