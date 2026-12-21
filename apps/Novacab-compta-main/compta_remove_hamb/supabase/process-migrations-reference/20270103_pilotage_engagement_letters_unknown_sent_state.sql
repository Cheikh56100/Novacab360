-- Novacab Process 0.6.127 — distinguer « non envoyé » de « état non renseigné ».
-- Les imports Excel vides ne doivent plus être convertis en « À envoyer ».
alter table public.pilotage_engagement_letters
  alter column sent drop not null;
-- Le DEFAULT false est conservé pour les nouvelles lettres créées manuellement :
-- elles démarrent bien « À envoyer ». L'import peut explicitement enregistrer NULL.
