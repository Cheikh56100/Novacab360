# Novacab Process 0.6.63 — distinction des statuts et des archives Novacab

## Correction du référentiel client
- Le bridge Novacab lit désormais `data.archiveDossier` en plus de `data.statutDossier`.
- Le mapping conserve la structure native de `archiveDossier` (objet `{ date, par }` ou valeur nulle) sans la réduire à un booléen.
- L'archivage administratif est déterminé uniquement par `archiveDossier`, conformément au fonctionnement de Novacab.
- Les statuts métier `actif`, `inactif`, `transfert`, `cloture`, etc. restent distincts de l'archivage.

## Vues du répertoire
- Dossiers actifs : statut actif et dossier non archivé.
- Inactifs / transférés : dossiers non archivés dont le statut métier n'est pas actif.
- Dossiers archivés : dossiers portant un marqueur `archiveDossier` réel.
- Tous les dossiers : ensemble des dossiers accessibles à l'utilisateur selon la RLS Novacab.
- Le badge d'un dossier réellement archivé indique « Archivé », indépendamment de son statut métier.

## Sécurité et données
- Bridge toujours en lecture seule sur `clients`, `team` et `portefeuilles`.
- Aucune migration ni écriture Supabase nécessaire.
- Aucun dossier Novacab n'est recréé et aucun statut de procédure n'est présumé validé.

## Vérifications
- Tests automatisés et contrôle de syntaxe exécutés lors de la préparation de l'archive ; voir le compte rendu de livraison.
- Tests automatisés : 243/243 réussis (`npm test`).
- Syntaxe des modules JavaScript modifiés : vérifiée avec `node --check`.
- Build Vite non exécuté : dépendance/binaire `vite` absent de l'environnement (`vite: not found`).
- Archive finale contrôlée avec `zipfile.testzip`.
