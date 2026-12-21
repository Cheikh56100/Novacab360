# Rapport de réalisation — Novacab, lots 1 à 6

Date : 29 novembre 2026

## Synthèse

Les six chantiers ont été traités dans les sources Novacab Process et Compta et dans six scripts SQL ordonnés. Les tests automatisés des deux dépôts passent. Les migrations et Edge Functions restent **non déployées** : cette livraison est une préparation de correction, pas une mise en production.

| Lot | Travail réalisé | État réel |
|---|---|---|
| 1. Identité, rôles, invitations | Durcissement du trigger de rôles, listing sans effet de bord, activation d'invitation verrouillée | Code et SQL préparés |
| 2. Transitions, délégations | RPC de création, délégation nominative/à durée, validation CDM/admin, passation, historique, blocage des changements directs ; UI Process/Compta adaptée | Code et SQL préparés ; écran de gestion des délégations à intégrer |
| 3. Suppression quatre yeux | DELETE direct révoqué, fonction interne protégée, file de nettoyage Storage et Edge Function de reprise | Code et SQL préparés |
| 4. LCB-FT confidentiel | Lecture/historique journalisés, écriture par RPC, snapshots non sensibles, accès direct aux tables révoqué | Code et SQL préparés |
| 5. Budgets et MyUnisoft | TRUNCATE révoqué, écritures MyUnisoft serveur, nouveau modèle de prestations datées, Bilan et AG/AGO séparés, calcul annuel proratisé | Backend et API préparés ; écran budgétaire non basculé et reprise historique à confirmer |
| 6. Lettres, Yousign, SharePoint | Signature Yousign réservée au serveur après lecture fournisseur ; indexeur Graph SharePoint sous `DP/Lettre de mission` | Yousign préparé ; SharePoint nécessite les secrets/identifiants Graph et l'interface/planification reste à intégrer |

## Livrables

- `NOVACAB-CORRECTIONS-LOTS-1-6.zip` : six scripts SQL, sources modifiées, Edge Functions, tests et notes de configuration.
- `Novacab-Process-0.6.303-LOTS-1-6.zip` : archive Process mise à jour.
- `Novacab-Compta-0.6.125-LOTS-1-6.zip` : archive Compta mise à jour et références des migrations partagées.
- `README-EXECUTION-ET-ETAT.md` : détails et ordre d'exécution.
- `SHAREPOINT-GRAPH-CONFIG.md` : configuration Microsoft Graph requise.
- `BUDGET-MODELE-PRESTATIONS.md` : modèle budgétaire et limites de reprise.
- `VALIDATION-TESTS.md` : résultats des tests et vérifications non exécutées.

## Tests

- Process : 692 tests réussis, 0 échec, 1 ignoré.
- Compta : 269 tests réussis, 0 échec, 0 ignoré.
- 6 modules API JavaScript vérifiés avec `node --check`.
- 4 Edge Functions vérifiées au niveau parsing TypeScript avec `tsc --noEmit --noCheck`.

## Points qui empêchent une mise en production immédiate

1. Le suivi distant des migrations Supabase est absent dans les résultats précédents. Il ne faut pas lancer `db push` ni rejouer les 122 migrations candidates.
2. Les scripts SQL n'ont pas été exécutés sur PostgreSQL et les corps exacts de toutes les fonctions distantes n'ont pas été exportés. Un rapprochement final des objets de production est requis avant application.
3. Le nouveau modèle de prestations budgétaires est additif ; l'ancien montant agrégé `bilan_ag_ht` ne peut pas être séparé automatiquement entre Bilan et AG/AGO. L'écran budgétaire doit encore être basculé.
4. SharePoint nécessite `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_SHAREPOINT_DRIVE_ID`, `MS_SHAREPOINT_ROOT_PATH` et le mode de nommage des dossiers. Le scanner détecte la présence des fichiers, pas la validité des signatures.
5. Aucune API ou webhook Devizen n'était disponible ; la vérification Devizen reste à connecter.
6. Aucun build Vite n'a été lancé, car `node_modules` est absent des archives ; aucune installation de dépendances n'a été faite.

Aucune migration, fonction Edge ou modification de production n'a été appliquée.
