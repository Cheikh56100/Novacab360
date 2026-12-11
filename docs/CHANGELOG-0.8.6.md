# NOVACAB 360 — Changelog 0.8.6

## Mutualisation des API de création et d'ouverture des dossiers

- Création de `@novacab/clients/clientCreationRepository`, service commun piloté par injection du client Supabase.
- Process et Compta utilisent désormais ce même service pour rechercher les doublons SIREN, lire/créer/modifier/supprimer les prospects, demander l'ouverture, charger l'équipe d'ouverture, créer le client, synchroniser le budget initial et gérer les paramètres d'approbation.
- Les fichiers applicatifs `clientCreationApi.js` deviennent des façades fines : ils injectent leur client Supabase et leurs paramètres locaux.
- La divergence historique est préservée par l'option `includeBillingMode` : activée dans Process, désactivée dans Compta.
- Les appels RPC, leur ordre, les paramètres, les messages d'erreur et les contrôles métier existants sont conservés.
- Ajout de quatre tests de caractérisation du repository : lecture/écriture des prospects dans les deux modes, modification/suppression, séquence création + synchronisation du budget, et erreur de synchronisation après création.
- Les tests statiques Process/Compta qui vérifiaient l'ancien emplacement du code vérifient désormais l'implémentation mutualisée.

## Résultats des tests

- CORE : 30 réussis, 0 échec.
- Process : 760 réussis, 1 ignoré, 0 échec.
- Compta : 320 réussis, 0 échec.
- Total : **1 110 réussis, 1 ignoré, 0 échec**.
- `npm run test:all` exécuté avec succès.
- Les builds Vite n'ont pas été exécutés dans cette tranche.
- Aucun déploiement applicatif, aucune migration Supabase et aucune donnée métier n'ont été modifiés.

## Limites et prochaine étape

La mutualisation porte sur le service d'accès et les opérations de création/ouverture. Les composants d'interface, les règles de portefeuille propres aux applications et les workflows métier restent dans leurs applications. Les tests utilisent un client Supabase simulé ; aucun dossier réel n'a été créé ou modifié.
