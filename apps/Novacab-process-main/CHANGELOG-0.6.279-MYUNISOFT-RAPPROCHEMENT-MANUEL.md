# Novacab Process 0.6.279 — Rapprochement manuel MyUnisoft

## Évolution

Le connecteur MyUnisoft de Novacab Process dispose désormais d'une file de contrôle manuel exploitable depuis l'écran « Applications connectées ».

- Les écritures renvoyées par MyUnisoft sont conservées dans `process_myunisoft_entries_staging` lorsqu'un identifiant externe stable est présent.
- Les écritures sans identifiant stable sont comptabilisées et signalées, sans création d'identifiant artificiel.
- La lecture d'un dossier est refusée côté serveur si son identifiant ne figure pas dans la liste des sociétés accessibles par les identifiants du cabinet.
- La file affiche les 100 écritures les plus récentes du dossier sélectionné, le payload source, la date, le journal et les références de pièce disponibles.
- Un responsable peut classer chaque écriture (facture/honoraires, règlement/encaissement, autre ou à qualifier), choisir un client, associer une facture Novacab existante, saisir le montant contrôlé et ajouter une note.
- Les décisions et leurs modifications sont historisées dans `process_myunisoft_reconciliation_events`.
- Les contrôles SQL valident le portefeuille, l'appartenance du client, la cohérence client-facture et le rôle du responsable.

## Cloisonnement des données métier

Cette étape n'insère ni ne modifie aucune facture, aucun règlement, aucun reçu et aucune allocation de règlement. Elle enregistre uniquement les décisions dans la file de rapprochement dédiée. Aucune automatisation de lettrage ou d'affectation comptable n'est activée.

## Déploiement requis

Avant utilisation en production, appliquer dans l'ordre les migrations du connecteur MyUnisoft (`20270120_process_myunisoft_connector.sql`) puis de la file de rapprochement (`20270122_process_myunisoft_reconciliation_review.sql`). Déployer ensuite la fonction Edge `process-myunisoft` et tester avec un responsable et un utilisateur non responsable sur un dossier MyUnisoft de préproduction.

## Vérifications locales

- Tests Process : 641 réussis, 0 échec, 1 ignoré.
- Analyse syntaxique JSX et TypeScript : réussie.
- Build Vite : non exécuté/validé dans cet environnement, dépendance Vite absente.
- Migration Supabase : non exécutée sur une base distante dans cet environnement.
- Le format réel des identifiants et des dates des écritures doit encore être confirmé avec un flux réel du cabinet ; les écritures sans identifiant stable restent hors file et sont signalées.
