# @novacab/budgets

Socle métier partagé des budgets et prestations de NOVACAB 360.

- Catalogue canonique des prestations : comptabilité, box, paie, bilan, AG/AGO.
- Calculs HT/TTC et taux de TVA.
- Agrégation des prestations versionnées sans double comptabilisation avec les budgets historiques.
- Respect du mode de facturation : les dossiers annuels ou « à confirmer » ne contribuent pas aux totaux mensuels.
- Dépôt Supabase injecté, commun à Process et Compta, pour lire les versions, modifier une prestation via RPC et charger le calcul annuel serveur.

Les dates d'effet, l'historique et les contrôles d'autorisation restent imposés par les RPC Supabase. Ce package ne contourne jamais les droits serveur.
