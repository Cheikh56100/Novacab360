# Recette fonctionnelle — Facturation et encaissements

Cette recette doit être exécutée dans un portefeuille de test, avec un client fictif. Ne pas utiliser une facture client réelle pour les essais de règlement ou de rapprochement.

## Préparation

- Vérifier que les migrations `20261117`, `20261118`, `20261119`, `20261203` et `20261204` ont été appliquées dans l'ordre requis.
- Vérifier que les tables `pilotage_quotes`, `pilotage_invoices`, `pilotage_receipts`, `pilotage_receipt_allocations`, `pilotage_bank_imports`, `pilotage_bank_transactions` et `pilotage_bank_matches` existent.
- Utiliser un compte membre actif du portefeuille de recette.
- Créer un client de test et renseigner l'identité légale de l'entreprise de test.

## Scénario A — devis et facture

1. Ouvrir **Devis & facturation**, créer un devis pour le client de test avec une ligne simple (ex. 100 € HT, TVA 20 %).
2. Enregistrer le brouillon, quitter l'éditeur, le rouvrir et vérifier que les lignes et totaux sont conservés.
3. Renseigner une date de validité égale ou postérieure à la date d'émission et émettre le devis.
4. Vérifier l'attribution d'un numéro `DEV-AAAA-NNNN` et le statut émis.
5. Créer une facture avec une ligne de 100 € HT et 20 % de TVA, une échéance valide et les mentions légales.
6. Émettre la facture et vérifier le numéro `FAC-AAAA-NNNN`, le TTC de 120 € et le statut `issued`.
7. Tenter de modifier le montant ou de remettre la facture en brouillon : la base doit refuser la modification.

**Attendu :** devis et facture enregistrés, numérotés à l'émission et immuables après émission.

## Scénario B — règlement manuel

1. Dans **Encaissements**, saisir un règlement de 50 € pour la facture de test, à la date du jour, en virement.
2. Confirmer l'enregistrement.
3. Vérifier dans la facture que `paid_amount` vaut 50 € et que le statut devient `partially_paid`.
4. Saisir un second règlement de 70 € sur la même facture.
5. Vérifier que `paid_amount` vaut 120 € et que le statut devient `paid`.
6. Tenter un règlement affecté supplémentaire : il doit être refusé car le solde est nul.

**Attendu :** les règlements sont enregistrés une seule fois, l'affectation et la mise à jour de la facture sont atomiques, aucun dépassement n'est possible.

## Scénario C — import CSV et doublons

Créer un fichier CSV de test avec séparateur `;` et les colonnes `Date opération;Montant;Libellé;Référence;Tiers`, comprenant :

```csv
Date opération;Montant;Libellé;Référence;Tiers
06/11/2026;120,00;Virement client;REC-TEST-001;Client test
07/11/2026;-12,50;Frais bancaires;FRAIS-TEST-001;Banque
```

1. Importer le fichier et vérifier qu'il crée deux mouvements.
2. Vérifier que le mouvement de 120 € est candidat au rapprochement et que le débit de -12,50 € ne l'est pas.
3. Réimporter exactement le même fichier : les deux lignes doivent être comptées comme doublons, sans nouvelle transaction.
4. Importer un fichier avec une date impossible (ex. `31/02/2026`) : l'import doit être refusé avant écriture.

**Attendu :** aperçu cohérent, doublons ignorés, mouvements débiteurs conservés mais exclus des propositions d'encaissement, aucune importation partielle en cas de ligne invalide.

## Scénario D — rapprochement bancaire confirmé

1. Utiliser une facture de test ayant un reste dû de 120 €.
2. Importer un mouvement créditeur de 120 €.
3. Vérifier qu'une proposition exacte apparaît sans confirmation automatique.
4. Confirmer manuellement le rapprochement.
5. Vérifier la création d'un règlement, d'une affectation et d'une ligne dans `pilotage_bank_matches` avec `status='confirmed'`.
6. Vérifier que le mouvement passe à `matched` et la facture à `paid`.
7. Tenter de confirmer une deuxième fois le même mouvement : l'opération doit être refusée.

**Attendu :** aucune écriture avant confirmation, puis rapprochement et règlement enregistrés dans la même transaction SQL.

## Scénario E — cloisonnement

1. Se connecter avec un utilisateur d'un autre portefeuille.
2. Vérifier qu'il ne peut ni lire ni modifier les documents, règlements et mouvements du portefeuille de test.
3. Vérifier qu'un appel RPC avec un identifiant de portefeuille non autorisé est refusé.

**Attendu :** aucune donnée inter-portefeuille n'est exposée.

## Résultat à consigner

Pour chaque scénario, noter `Réussi`, `Échoué` ou `Non testé`, avec le message d'erreur exact en cas d'échec. Ne pas passer en production tant que les scénarios B, D et E ne sont pas validés.

Cette recette est un protocole de test ; elle ne prouve pas à elle seule que les scénarios ont été exécutés sur le projet déployé.
