# NOVACAB 360 0.8.176 — Retrait des références Devizen

- Suppression des références Devizen dans les écrans actifs de NOVACAB Process, NOVACAB Compta et NovaCab Facturation.
- Retrait de l’ancienne ligne de checklist dédiée aux documents Devizen ; les contrôles de l’acceptation de mission et de la lettre de mission sont conservés.
- Reformulation neutre du contrôle des lettres détectées dans SharePoint.
- Conservation des fonctions NOVACAB de devis, facturation et suivi documentaire pour les clients déjà enregistrés.
- Audit Supabase : aucune table, fonction, vue, contrainte, politique RLS ou bucket nommé/référencé Devizen n’a été trouvé. Les tables NOVACAB de devis et de lettres de mission sont conservées.
- Aucune migration Supabase destructive n’est nécessaire : aucun objet Devizen dédié n’a été identifié.
