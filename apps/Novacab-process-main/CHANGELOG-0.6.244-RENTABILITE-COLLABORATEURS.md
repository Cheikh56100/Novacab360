# Novacab Process 0.6.244 — Rentabilité des collaborateurs

- Ajout dans **Budget** d'un onglet **Rentabilité des collaborateurs**. Novacab Compta n'est pas modifié.
- Pour chaque collaborateur, consolidation des budgets annuels HT des dossiers dont il est le collaborateur principal dans la fiche client Novacab (`collaborateur_id` / `responsableId`). Un dossier n'est compté qu'une fois par identifiant client ; les dossiers sans budget sont signalés séparément.
- Affichage des deux lectures demandées : budget HT / salaire brut annuel (objectif initial 3×) et budget HT / coût employeur annuel (objectif initial 3×).
- Les deux coefficients sont modifiables individuellement par collaborateur et par exercice.
- Le salaire brut et le coût employeur sont saisis manuellement à partir des données de paie du cabinet ; aucune estimation automatique n'est faite.
- Les données salariales sont stockées dans `process_collaborator_costs`, séparées par portefeuille et exercice. RLS : lecture et écriture réservées aux profils actifs admin, super_admin, expert et directeur de mission. Les collaborateurs ne disposent pas de l'accès aux données salariales.
- Migration Supabase à appliquer : `supabase/migrations/20270110_process_collaborator_profitability.sql`.
- Le calcul porte sur le budget annuel HT, pas sur le chiffre d'affaires facturé ou encaissé. Les budgets manquants ne sont pas assimilés à zéro.
