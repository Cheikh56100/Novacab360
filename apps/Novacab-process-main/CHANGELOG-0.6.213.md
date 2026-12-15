# Novacab 0.6.213

- Correctif des privilèges SQL sur `public.ldm_prospects` pour les deux applications.
- Lecture et écriture des champs de création client accordées aux utilisateurs authentifiés, avec contrôle RLS limité au portefeuille.
- Les champs de décision et de conversion restent protégés et gérés par les fonctions RPC.
- Migration à exécuter une seule fois sur le projet Supabase partagé : `20261123_novacab_ldm_prospects_permissions_fix.sql`.
