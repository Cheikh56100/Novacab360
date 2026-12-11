# NOVACAB 360 — Version 0.8.20

## Sécurisation du chargement EBICS dans Compta

- `listEbicsProcedures` exige désormais un `portefeuilleId` valide.
- La requête `pilotage_procedures` applique explicitement le filtre `portefeuille_id` avant de charger les procédures EBICS.
- Les deux chemins du hub Administration Compta (chargement initial et actualisation/synchronisation) transmettent le portefeuille courant.
- Ajout de deux tests de non-régression couvrant l'obligation du portefeuille et les deux appels applicatifs.
- Aucun changement de schéma, de policy, de fonction SQL, ni de donnée Supabase.

## Vérifications

- Tests ciblés EBICS : 2 réussis, 0 échec.
- Tests Core : 82 réussis, 0 échec.
- Tests Process : 772 réussis, 1 ignoré, 0 échec.
- Tests Compta : 323 réussis, 0 échec.
- Total : 1 177 réussis, 1 ignoré, 0 échec.
- Les builds Process et Compta de la version 0.8.19 ont été confirmés réussis par l'utilisateur sous Windows. Les builds 0.8.20 restent à effectuer après extraction et installation des dépendances.
