-- NOVACAB 360 — Retrait des grants Power BI sur les tables sensibles d'accès et de confidentialité.
-- Le rôle powerbi_readonly ne dispose pas de BYPASSRLS et aucune policy ne lui donne accès ;
-- ce retrait applique aussi le principe du moindre privilège au niveau GRANT.
REVOKE SELECT ON TABLE
  public.client_access_credentials,
  public.client_access_vault_audit,
  public.client_access_vaults,
  public.dossier_flag_access_log,
  public.lcbft_confidential_declaration_access_log,
  public.nfi_confidential_access,
  public.pilotage_ebics_coverage,
  public.user_app_access
FROM powerbi_readonly;
