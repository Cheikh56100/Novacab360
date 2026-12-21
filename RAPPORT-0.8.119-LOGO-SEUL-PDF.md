# Rapport de livraison — NOVACAB Facturation 0.8.119

## Modification

Dans l’onglet **Identité de l’entreprise**, une case à cocher permet désormais d’afficher uniquement le logo dans le bloc émetteur des PDF. Lorsqu’elle est activée, le nom et l’adresse du bloc émetteur sont masqués. Le pied de page légal reste inchangé. Le libellé générique « Votre entreprise » a été supprimé dans tous les cas.

Le paramètre `logo_only` est stocké sur `pilotage_company_identity`, puis repris automatiquement dans `company_snapshot` des nouveaux documents.

## Base Supabase

Migration appliquée au projet `ybewryneaksqhtlagvxk` : `20261218221133_novacab_facturation_logo_only_identity`.
La colonne a été relue dans `information_schema` : `boolean NOT NULL DEFAULT false`.

## Vérifications

- Tests Node : 23 réussis, 0 échec.
- Version racine et lockfile : 0.8.119.
- Build Vite non exécuté : la commande `npm run build:facturation` échoue car le binaire `vite` n’est pas présent dans l’environnement de cette application.
