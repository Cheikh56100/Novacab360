# NOVACAB 360 — Rapport d'audit 0.8.110

## Périmètre réalisé
- Contrôle des archives 0.8.108 et 0.8.109 : intégrité ZIP vérifiée.
- Audit statique du portail, de la navigation OFX Bridge, du contrôle d'accès et du lanceur local unifié.
- Correction du générateur `novacab-config.js` dans `scripts/dev-local-unified.mjs` : le fichier généré se termine désormais par un véritable saut de ligne JavaScript, et non par les caractères littéraux `\\n`.
- Ajout de trois tests de non-régression dans `apps/portal/tests/ofx-local-config.test.js`.
- Aucun changement de données métier, aucune migration, aucune écriture Supabase.

## Diagnostic OFX Bridge
L'application est bien présente sous `apps/portal/public/ofx-bridge/` et le portail pointe vers `/ofx-bridge/`. Le contrôle d'accès attend `novacab-config.js`, généré au démarrage par `scripts/dev-local-unified.mjs`. L'archive ne contient pas ce fichier car il est produit à l'exécution. L'audit a trouvé en plus un défaut d'échappement dans la génération du fichier, corrigé ici.

Le message « Configuration Supabase du portail introuvable » est cohérent avec l'absence du fichier ou l'absence de sa configuration au moment du chargement. La correction est couverte par des tests de source et d'ordre de chargement, mais le parcours navigateur avec session Supabase réelle reste à vérifier.

## Tests automatisés
Commande : `npm run test:all`

| Suite | Tests | Réussis | Échecs | Ignorés |
|---|---:|---:|---:|---:|
| Core | 96 | 96 | 0 | 0 |
| Process | 758 | 757 | 0 | 1 |
| Compta | 532 | 532 | 0 | 0 |
| Portail | 48 | 48 | 0 | 0 |
| UI partagée | 37 | 37 | 0 | 0 |
| Auto-saisie | 44 | 44 | 0 | 0 |
| Suivi Avis | 7 | 7 | 0 | 0 |
| Suivi AGO | 1 | 1 | 0 | 0 |
| Temps | 11 | 11 | 0 | 0 |
| Facturation | 54 | 54 | 0 | 0 |
| **Total** | **1 588** | **1 587** | **0** | **1** |

Le contrôle syntaxique `node --check scripts/dev-local-unified.mjs` réussit.

## Limites restantes
- Compilation Vite non exécutée : le binaire `vite` n'est pas installé dans cet environnement (`vite: not found`).
- Aucun test navigateur réel, aucune connexion à une session Supabase utilisateur.
- Le comportement OFX Bridge doit encore être confirmé dans un navigateur local avec le lanceur `npm run dev:local`.
- Les tests automatisés ne remplacent pas un contrôle visuel desktop/mobile.

## Sécurité et périmètre
- Aucun secret `service_role` ajouté.
- Aucun changement de droits ou de données Supabase.
- Cette livraison reste un chantier séparé et ne remplace pas la version locale principale.
