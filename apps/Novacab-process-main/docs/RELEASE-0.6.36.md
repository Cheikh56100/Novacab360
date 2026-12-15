# Novacab Process 0.6.36

## Suivi des diligences LCB-FT

- Consolidation du suivi des pièces justificatives liées aux diligences.
- Statuts de pièce : non requise, attendue, reçue, contrôlée et validée, à régulariser.
- Association obligatoire d'un document du dossier pour les statuts reçue et validée.
- Horodatage automatique et identification du collaborateur ayant validé la pièce.
- Indicateurs séparés pour les diligences terminées, les pièces attendues / à régulariser et les échéances dépassées.
- Remontée au tableau de bord des pièces attendues ou à régulariser, y compris si le contrôle associé est marqué terminé.
- Conservation de l'historique append-only existant.

## Migration à appliquer

`supabase/migrations/20261206_pilotage_lcbft_diligence_documents.sql`

La migration ne modifie aucune donnée Supabase à distance. Elle doit être appliquée dans le projet Supabase du cabinet avant d'utiliser les nouveaux champs.

## Contrôles locaux

- `npm test` : 157 réussis, 0 échec.
- `npm run build` : non exécuté, Vite absent de l'environnement ; `npm ci` n'a pas abouti dans le délai disponible.
- Archive ZIP : contrôlée après création.

## Périmètre

Outil interne au cabinet uniquement. Aucun parcours client à distance ni espace de déclaration de soupçon n'est ajouté à cette version.
