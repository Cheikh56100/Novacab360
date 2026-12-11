# 0.6.121 — Motifs de fin de mission et dénomination du suivi bilan

- Enrichissement des motifs de fin de mission : insatisfaction, désaccords, liquidation amiable/judiciaire, dissolution, radiation, cessation, mise en sommeil, fusion/absorption, TUP, cession, changement d’expert-comptable, reprise interne, impayés, risques et autres situations.
- Remplacement de l’intitulé « Initiative Novacab » par « Initiative cabinet », y compris pour l’affichage des anciens dossiers.
- Ajout d’un champ distinct « À l’initiative de » : client, cabinet, décision commune ou événement extérieur/indépendant.
- Dans le suivi des bilans, la dénomination affichée est désormais reprise de la fiche client actuelle, en conservant le rattachement par identifiant du dossier.
- Aucun changement de schéma Supabase requis : les informations de fin de mission sont stockées dans le champ JSONB existant.
