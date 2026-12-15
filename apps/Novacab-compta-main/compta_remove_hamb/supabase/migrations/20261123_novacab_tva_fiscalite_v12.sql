-- Novacab Compta — extension du référentiel TVA & Fiscalité v1.2
-- Ajout des familles d'impôts et taxes complémentaires sans modifier les déclarations existantes.

alter table public.tax_declarations
  drop constraint if exists tax_declarations_type_check;

alter table public.tax_declarations
  add constraint tax_declarations_type_check
  check (type in (
    'ca3','ca12','des','etat_recapitulatif','oss',
    'is_acompte','is_solde','contribution_is','ir_acompte','ir_solde',
    'cfe','cvae','ifer','taxe_fonciere',
    'taxe_essieu','taxe_salaires','pas','taxe_apprentissage',
    'rcm','tgap','accises_energetiques','taxe_conventions_assurances',
    'tvvi','taxe_sejour','taxes_vehicules','autre'
  ));

notify pgrst, 'reload schema';
