-- Taux de TVA facturé au niveau du budget. NULL conserve l'incertitude historique ;
-- l'application applique alors le taux historique par défaut de 20 % jusqu'à validation.
begin;
alter table public.process_client_budgets
  add column if not exists vat_billing_rate numeric(5,2);
alter table public.process_client_budgets
  drop constraint if exists process_client_budgets_vat_billing_rate_check;
alter table public.process_client_budgets
  add constraint process_client_budgets_vat_billing_rate_check
  check (vat_billing_rate is null or (vat_billing_rate >= 0 and vat_billing_rate <= 100));
comment on column public.process_client_budgets.vat_billing_rate is
  'Taux de TVA des honoraires de ce budget, en pourcentage. NULL signifie taux historique non confirmé.';
commit;
