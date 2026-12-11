# Novacab Process 0.6.319 — Realtime client fiabilisé

- Regroupement des abonnements `clients` et `pilotage_client_profiles` dans un canal par portefeuille.
- Filtre portefeuille sur les événements `clients` INSERT/UPDATE.
- Abonnement DELETE distinct sans filtre, conformément à la limite Supabase Realtime.
- Debounce partagé de 400 ms, nettoyage du timer et du canal, protection contre les réponses tardives après démontage.
- Contrat de test adapté aux abonnements filtrés, DELETE, debounce et cleanup.

Cette évolution ne modifie pas encore la RPC d'écriture ni les règles de fusion et d'autorisation.
