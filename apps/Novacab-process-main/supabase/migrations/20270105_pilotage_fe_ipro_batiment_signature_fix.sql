-- Novacab Process 0.6.141 — I PRO BATIMENT a choisi sa propre PA.
-- Sa lettre FE ne doit donc pas être considérée comme signée par le client.
-- Migration ciblée, rejouable et limitée au dossier concerné.
update public.pilotage_engagement_letters l
   set client_signed = false,
       client_signed_at = null
  from public.clients c
 where l.client_id = c.id::text
   and l.portefeuille_id = c.portefeuille_id::text
   and l.letter_type = 'facturation_electronique'
   and upper(trim(coalesce(c.data->>'nom', ''))) = 'I PRO BATIMENT'
   and (l.client_signed is distinct from false or l.client_signed_at is not null);

-- Confirme aussi explicitement le choix client ; le nom ARTINOVE, s'il est renseigné, est conservé.
update public.pilotage_fe_followup f
   set pa_chosen_by_client = true
  from public.clients c
 where f.client_id = c.id::text
   and f.portefeuille_id = c.portefeuille_id::text
   and upper(trim(coalesce(c.data->>'nom', ''))) = 'I PRO BATIMENT'
   and f.pa_chosen_by_client is distinct from true;
