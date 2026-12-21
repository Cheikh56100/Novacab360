# Rapport technique 0.8.130

## Diagnostic
La suppression effectuée par `supabase.from('pilotage_invoices').delete()` ne disposait pas de politique RLS DELETE. Le rôle authentifié avait des politiques SELECT/INSERT/UPDATE, mais pas DELETE. L'opération ne pouvait donc pas supprimer les factures via l'API.

La bannière « Transition de statut non autorisée (sent vers issued) » est un problème distinct : l'écran proposait un statut interdit par le déclencheur métier. L'interface a été corrigée pour ne proposer que les transitions autorisées.

## Correctif
- RPC `pilotage_delete_davidsen_test_invoices(text)` appliqué à Supabase.
- Contrôle du portefeuille et du rôle responsable via `pilotage_inventory_is_manager`.
- Suppression strictement limitée aux factures MyUnisoft DAVIDSEN.
- Refus si des règlements, rapprochements ou prévisionnels sont liés.
- Appel du RPC depuis le bouton de nettoyage.

## Vérifications
- Migration appliquée avec succès.
- RPC exécutable par `authenticated`.
- 28 factures DAVIDSEN étaient encore présentes au diagnostic; aucune n'a été supprimée durant la préparation de cette version.
- Tests automatisés : voir résultat de la suite Node dans le journal de validation.
- Build Vite non exécuté dans cet environnement (dépendances Vite absentes).
