# Novacab Process 0.6.115

## Correction du suivi EBICS actif sans banque

- Le statut général Novacab `administration.tools.ebics` est désormais pris en compte dans la couverture EBICS.
- `en_cours` et `installe` sont considérés actifs même lorsque `ebicsBanks` est vide ou absent.
- Les dossiers EBICS actifs sans banque sont visibles séparément et ne sont pas classés comme non actifs.
- Les banques affichées dans la couverture sont lues depuis les données Novacab en lecture seule.
- Le diagnostic de synchronisation ajoute des compteurs agrégés des statuts EBICS et des dossiers actifs sans banque.
- Aucun changement n'est apporté au projet Novacab ni à ses migrations/RLS.

## Vérifications

- Tests automatisés : 368 réussis, 0 échec, 1 ignoré.
- Build Vite : non exécuté, dépendances indisponibles dans l'environnement de préparation.
