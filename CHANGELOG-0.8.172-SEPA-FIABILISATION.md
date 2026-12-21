# NOVACAB 360 – 0.8.172 – Fiabilisation SEPA

- Recharge des mandats strictement par cabinet et prospect.
- Annulation des chargements asynchrones lors du changement de prospect.
- Préremplissage des champs depuis le mandat existant, sans conserver les coordonnées du prospect précédent.
- Gestion de la collision de création concurrente : relecture du mandat existant après conflit d’unicité.
- Mise à jour du mandat courant uniquement ; les mandats révoqués ou expirés sont conservés dans l’historique et ne sont pas réactivés par modification.
- Masquage partiel de l’IBAN dans l’historique.

Validation : 25 tests du module Entrée en mission réussis. Build Vite non exécuté : dépendances Vite non présentes dans cet environnement.
