# Novacab Compta 0.6.153

- Fermeture des POP conservée dans localStorage pour garantir la persistance après actualisation sur le navigateur.
- Synchronisation de la fermeture avec Supabase pour la persistance du compte entre appareils, via la table `novacab_pop_dismissals` (migration déjà fournie dans la version POP précédente).
- Une fermeture ne supprime pas l'annonce du centre POP.

- Correction du `ReferenceError: operationalClients is not defined` dans la vue TVA du Suivi annuel : la matrice reçoit désormais le prop `clients` de TaxPage.
