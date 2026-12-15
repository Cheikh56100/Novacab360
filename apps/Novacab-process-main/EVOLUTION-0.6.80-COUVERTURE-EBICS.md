# Novacab Process 0.6.80 — Couverture EBICS par dossier

## Objectif
Le pilotage EBICS mesure désormais la couverture au niveau du dossier client actif, et non uniquement le volume de banques actives.

## Évolutions
- Dénominateur : tous les dossiers clients actifs du portefeuille ; les dossiers inactifs, transférés ou archivés sont exclus.
- Un dossier est couvert dès qu'au moins une banque EBICS est active et validée.
- Affichage des dossiers équipés `X/Y`, des dossiers sans EBICS `X/Y`, du taux de couverture et du nombre de dossiers sans motif.
- Liste des dossiers actifs non couverts avec motif d'absence et commentaire facultatif.
- Motifs : absence de compte bancaire professionnel, documents client en attente, ouverture de compte en cours, demande EBICS auprès de la banque, banque incompatible, refus client, autre motif.
- Le choix « Autre motif » impose une précision.
- Les motifs sont conservés dans une table dédiée, indépendamment des procédures EBICS par banque.

## Migration requise
Appliquer `supabase/migrations/20261119_pilotage_ebics_coverage_reasons.sql` avant d'utiliser l'enregistrement des motifs.

## Règle de comptage
Plusieurs banques EBICS pour un même client ne comptent qu'une seule fois. Une banque doit être active et au statut validé pour que le dossier soit considéré équipé.
