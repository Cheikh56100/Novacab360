# Novacab Process 0.6.71 — Cockpit financier

Accessible depuis Administration & Direction → onglet « Cockpit financier ».
Profils autorisés : ceux de `process_is_admin` (admin, super_admin, expert, direction, directeur, associé), c'est-à-dire direction + administration.

## Cinq espaces
1. **Synthèse** : CA du mois et de l'année (HT), charges, factures en attente, marge avant autres charges, graphique 12 mois, alertes.
2. **Facturation & encaissements** : factures émises/réglées/impayées/en retard, prévisionnel d'encaissement à 3 mois, liste des soldes à encaisser.
3. **Dépenses & charges** : saisie manuelle (catégories : salaires, loyers, logiciels, téléphonie, matériel, prestataires, frais bancaires, EBICS, box, autres), récurrence mensuelle/trimestrielle/annuelle/ponctuelle.
4. **Rentabilité clients** : honoraires HT (12 mois glissants, moyennés depuis le premier mois d'activité) – coûts directs rattachés au client. Pas de temps passé.
5. **Outils & abonnements** : fournisseur, client concerné, renouvellement, statut actif / à résilier / résilié.

## Alertes calculées
Abonnement actif après sortie client · facture émise après clôture d'une sortie · factures impayées en retard · abonnement à échéance (30 jours) · hausse > 20 % des charges récurrentes vs moyenne des 3 mois précédents · client à marge négative.

## Données et sécurité
- Factures : lecture seule de `pilotage_invoices` (CA = `totals.ht`, impayé = `totals.ttc` – `paid_amount`). Aucune donnée existante n'est modifiée.
- Nouvelle table `process_finance_expenses` (migration `20261224_process_finance_cockpit.sql`), RLS : lecture/écriture réservées à `process_is_admin`.
- Prérequis : la migration `20261116_administration_direction_cockpit.sql` (fonction `process_is_admin`) doit être appliquée avant.

## Limites
- Les charges sont saisies à la main ; pas d'import comptable. Les montants sont HT.
- Les alertes « après sortie » reposent sur les demandes de sortie client (`sortie_client`) et le statut du dossier Novacab.
- La facturation récurrente n'est pas identifiée comme telle dans `pilotage_invoices` : elle n'a donc pas d'indicateur dédié.
- Les factures restent lisibles par tous les membres du cabinet via la RLS existante de `pilotage_invoices` ; seul le cockpit est réservé à la direction/administration.

## Raccordement aux demandes Novacab
- Novacab Process lit désormais la table `administration_requests` de Novacab (même projet Supabase) et l'affiche avec les demandes Process, repérées par le badge « Novacab ».
- Aucune migration supplémentaire : Novacab n'est pas modifié. Les droits restent ceux de la RLS de Novacab (rôles admin / expert du cabinet pour lire et traiter ; un collaborateur voit ses propres demandes).
- Le traitement fait dans Process (statut, responsable) est écrit dans `administration_requests` ; la checklist de sortie et le compte rendu sont stockés dans `metadata.process` de la demande, sans toucher aux autres champs.
- « Clôturée avec réserves » n'existe pas dans Novacab : la demande y est `termine`, avec `metadata.process.reserves = true`.
- Les résiliations, sorties de mission et sorties client reçoivent la checklist de sortie à la première ouverture.
- Les alertes du cockpit financier tiennent compte de ces demandes (résiliation, sortie de mission).
- Si la lecture de Novacab échoue (droits, table absente), un bandeau l'indique et les demandes Process restent utilisables.
