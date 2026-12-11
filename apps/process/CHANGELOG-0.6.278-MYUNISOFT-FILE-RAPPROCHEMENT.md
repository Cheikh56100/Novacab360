# Novacab Process 0.6.278 — File de rapprochement MyUnisoft

## Périmètre

Cette évolution concerne exclusivement **Novacab Process**. Aucun connecteur MyUnisoft ni écran dédié n'est ajouté à Novacab Compta.

## Fonctionnalités ajoutées

- Consultation des 100 écritures MyUnisoft les plus récentes conservées en staging pour le dossier sélectionné.
- Consultation du payload brut de chaque écriture afin de conserver le contexte source pendant le contrôle.
- Classification manuelle : facture/honoraires, règlement/encaissement, autre écriture ou à qualifier.
- Association facultative à un client du portefeuille et à une facture Novacab existante.
- Saisie d'un montant contrôlé et d'une note de rapprochement.
- Décision d'écarter une écriture, avec motif conservé.
- Journalisation des décisions et de leurs mises à jour.

## Sécurité

La migration `supabase/migrations/20270122_process_myunisoft_reconciliation_review.sql` crée une file de rapprochement séparée des tables de facturation.

La procédure `pilotage_myunisoft_save_reconciliation` :
- exige une session authentifiée et un rôle responsable du portefeuille ;
- vérifie que l'écriture source appartient au portefeuille ;
- vérifie que la facture et/ou le client sélectionné appartiennent au même portefeuille ;
- vérifie la cohérence entre le client choisi et le client de la facture ;
- journalise chaque création ou mise à jour de décision.

Les rôles authentifiés disposent uniquement de la lecture directe des décisions. Les écritures de rapprochement passent par la procédure contrôlée.

## Limites volontaires

- Aucun rapprochement automatique n'est encore activé : les correspondances sont proposées et enregistrées manuellement après examen humain.
- Aucune facture Novacab n'est créée ou modifiée.
- Aucun encaissement, reçu ou lettrage n'est créé ou modifié.
- Les comptes 411, 706, 512 et 53 restent des indices de lecture, pas une règle de classification automatique.
- Le rapprochement par référence externe et lettrage attend la validation du format réel des écritures renvoyées par le compte MyUnisoft du cabinet.

## Déploiement requis

1. Appliquer les migrations Process dans l'ordre, dont `20270122_process_myunisoft_reconciliation_review.sql`, après la migration du connecteur `20270120_process_myunisoft_connector.sql`.
2. Déployer la fonction Edge `process-myunisoft` déjà utilisée pour l'authentification et la prévisualisation.
3. Vérifier les droits RLS en préproduction avec un responsable et un utilisateur non responsable.
4. Connecter un dossier MyUnisoft de test, prévisualiser les écritures puis tester les classifications manuelles.
5. Vérifier qu'aucune ligne n'est créée dans `pilotage_invoices`, `pilotage_receipts` ou `pilotage_receipt_allocations` par cette fonctionnalité.

## Vérifications locales

- Process : 631 tests réussis, 0 échec, 1 test ignoré.
- Compta : 1 335 tests réussis, 0 échec.
- Build Vite : non validé, l'installation `npm ci` a expiré dans l'environnement de travail.
- Migration SQL : non exécutée sur une base Supabase dans cet environnement.
