# Novacab Process 0.6.245 — Rentabilité collaborateurs, chefs de mission et cabinet

Le module Budget > Rentabilité du cabinet & des équipes présente désormais trois niveaux complémentaires :

1. **Collaborateurs** : budgets HT des dossiers affectés via `responsableId` / collaborateur principal.
2. **Chefs de mission** : budgets HT des dossiers affectés via `chefMissionId`.
3. **Cabinet** : budget HT consolidé des dossiers actifs, compté une seule fois, comparé à la somme des salaires bruts et coûts employeur saisis pour les membres de l'équipe.

Les deux ratios sont maintenus partout : budget HT / salaire brut annuel et budget HT / coût employeur annuel. Les objectifs restent paramétrables par membre et par exercice.

Les données de coûts sont enregistrées dans la table existante `process_collaborator_costs`, isolées par portefeuille et exercice. Aucune nouvelle migration Supabase n'est nécessaire. Les coûts d'une personne ne sont comptés qu'une seule fois dans la consolidation du cabinet, même si cette personne apparaît dans les analyses collaborateurs et chefs de mission.

Les montants de coûts non renseignés ne sont pas estimés. Le tableau de bord affiche le taux de couverture afin d'éviter de présenter un ratio général incomplet comme un résultat définitif. Novacab Compta n'est pas modifié.
