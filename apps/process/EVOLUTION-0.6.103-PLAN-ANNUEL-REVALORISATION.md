# Évolution 0.6.103 — Plan annuel de revalorisation des honoraires

## Emplacement
Administration & Direction > Cockpit financier > Honoraires comptables.

## Fonctionnalités
- Création d'une campagne annuelle avec sélection de clients actifs disposant d'honoraires annuels HT.
- Taux prédéfinis de +5 %, +10 % et +15 %, date d'effet et note de campagne facultative.
- Calcul par client des nouveaux honoraires HT annuels et du gain annuel potentiel.
- Enregistrement d'une proposition par client, sans modification immédiate des honoraires contractuels.
- Blocage des doublons pour un même client et une même campagne annuelle.
- Circuit de suivi : À valider, Validée/Programmée, Refusée, Appliquée.
- Application explicite par la direction à partir de la date d'effet.
- Mise à jour de la fiche client et historisation par le trigger existant ; les montants HT et TTC de comptabilité et de paie sont revalorisés au même taux.
- Contrôle anti-écrasement : l'application est refusée si les honoraires de la fiche ont changé depuis la création de la proposition.

## Sécurité et données
- Nouvelle table `process_fee_revaluation_plans`, protégée par RLS et `process_is_admin(portefeuille_id)`.
- Fonction sécurisée `process_apply_fee_revaluation(uuid)` : vérifie les droits direction, le statut, la date d'effet et l'identité du snapshot tarifaire avant toute modification.
- La proposition et sa validation ne modifient pas les honoraires réels. Seule l'action « Appliquer » les met à jour.
- Les modifications réelles déclenchent l'historisation existante `pilotage_client_fee_history`.

## Migration Supabase
Appliquer `supabase/migrations/20270101_process_fee_revaluation_plan.sql` avant d'utiliser le plan annuel.

## Limites
- La programmation est visible dans l'application, mais l'application des tarifs n'est pas automatique : la direction doit déclencher « Appliquer » à la date prévue.
- Les taux proposés sont uniformes par proposition ; aucune ventilation par prestation n'est proposée dans cette version.
