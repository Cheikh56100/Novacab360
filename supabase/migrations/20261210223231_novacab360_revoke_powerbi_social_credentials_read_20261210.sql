-- NOVACAB 360 — Power BI n'a pas besoin de lire le coffre des accès organismes sociaux.
REVOKE SELECT ON TABLE public.acces_organismes_sociaux FROM powerbi_readonly;
