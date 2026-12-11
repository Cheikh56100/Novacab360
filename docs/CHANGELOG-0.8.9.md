# NOVACAB 360 — Changelog 0.8.9

## Cohérence du filtrage du référentiel client

- Le bridge de Process applique désormais dès le chargement `filterNovacabClientsForMember`, comme celui de Compta.
- Le filtre partagé applique le périmètre portefeuille, le statut actif du membre, les règles de rôle et les affectations ; les contrôles RLS Supabase restent l’autorité de sécurité.
- Le mode « Direction / Mes dossiers » de Process reste appliqué par l’interface après le chargement ; ce changement ne supprime donc pas le choix de mode des profils autorisés.
- Le diagnostic `clientsRemovedByRoleFilter` reflète désormais le nombre réellement écarté par le filtre du bridge, au lieu d’afficher systématiquement zéro.

## Divergences conservées volontairement

- Les signatures EBICS restent une capacité propre au registre administratif Process ; Compta n’expose pas cette opération dans son API administrative actuelle.
- Le paramètre `source` des tâches partagées reste spécifique à chaque application (`process` / `compta`).
- Les champs de synchronisation avancée propres à Process ne sont pas ajoutés au contrat Compta sans besoin fonctionnel démontré.

## Vérifications

- Tests CORE : 43 réussis, 0 échec.
- Tests Process : 762 réussis, 1 ignoré, 0 échec.
- Tests Compta : 320 réussis, 0 échec.
- Total : **1 125 réussis, 1 ignoré, 0 échec**.
- `npm run audit:shared` confirme 870 fichiers Process, 579 Compta, 165 chemins communs, 107 identiques et 58 divergents.
- Builds Vite et tests fonctionnels Supabase réel non exécutés à ce stade.
- Aucun déploiement applicatif ni migration Supabase effectué.
