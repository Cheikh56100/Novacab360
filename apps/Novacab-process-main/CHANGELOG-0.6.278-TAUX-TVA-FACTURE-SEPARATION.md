# 0.6.278 — Séparation du régime déclaratif et du taux de TVA facturé

- Le parcours de création distingue le régime déclaratif (CA3, CA12, franchise, non applicable), la périodicité et le jour limite.
- Le taux de TVA appliqué aux honoraires est saisi séparément et peut être paramétré de 0 à 100 %.
- Le calcul du budget TTC utilise le taux explicite via `resolveVatBillingRate`.
- La fiche client permet de consulter et modifier le taux facturé indépendamment du régime déclaratif.
- Les valeurs historiques sont reprises avec la règle de calcul antérieure lorsqu'aucun taux explicite n'existe.
- La migration `20270125_pilotage_prospect_vat_declarative_settings.sql` normalise les anciens libellés et synchronise les paramètres vers les dossiers convertis.

La migration reste à appliquer et valider sur Supabase de préproduction avant déploiement.

## Complément — suspension et reprise des honoraires
- Motif de suspension obligatoire, date prévisionnelle facultative et historique horodaté des événements.
- Reprise manuelle avec motif obligatoire et date effective ; aucune reprise automatique ni émission automatique de facture à l’échéance prévisionnelle.
- Totaux financiers du tableau de bord, comparaisons historiques, moyennes et répartitions CDM/collaborateurs exclusifs des budgets suspendus.
- Synchronisation complémentaire de la date d’ouverture du premier exercice depuis le référentiel client Novacab vers Process.
