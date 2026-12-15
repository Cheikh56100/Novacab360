# Novacab Process 0.6.67 — suppression des prospects et navigation clarifiée

## Modifications
- Ajout d'une action **Supprimer** sur chaque ligne de prospect et d'offre, avec confirmation nominative.
- Suppression réalisée via `pilotage_delete_prospect`, fonction SQL SECURITY DEFINER avec contrôle d'authentification, d'équipe active, de portefeuille et d'habilitation.
- Le créateur peut supprimer ses propres prospects ; les approbateurs configurés et le super-administrateur peuvent supprimer les prospects du portefeuille.
- Suppression refusée pour une demande d'ouverture en attente ou un prospect déjà converti en dossier Novacab. Aucun enregistrement de `public.clients` n'est supprimé.
- Retrait des onglets de navigation « Prospects & offres » / « Lettres de mission » à l'intérieur des deux passerelles. Les deux entrées restent accessibles séparément depuis le menu latéral.
- Correction de la fonction `pilotage_list_opening_team` : qualification de `ldm_prospects.id` par l'alias `lp` afin d'éviter `column reference "id" is ambiguous`.

## Migration à appliquer
`supabase/migrations/20261113_pilotage_prospect_delete_and_team_scope_fix.sql`

La migration ne supprime aucune donnée existante. Elle ajoute une fonction de suppression contrôlée et remplace la fonction de liste des collaborateurs.

## Vérifications
- Tests automatisés : à exécuter avec `npm test`.
- Build : à exécuter avec `npm run build`.
- Test Supabase réel : non effectué. La migration doit être appliquée avant d'utiliser le bouton Supprimer.
