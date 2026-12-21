# NOVACAB 360 — 0.8.191 — Stabilisation et pré-déploiement

## Corrections

- Remplacement de l'ancienne clé client par défaut non concordante par la clé publishable active du projet Supabase ; prise en charge prioritaire de `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Retrait du bouton temporaire de suppression des factures test DAVIDSEN après vérification qu'aucune facture importée correspondante n'existe dans la base distante. La RPC historique reste à révoquer dans une migration post-déploiement.
- Harmonisation des feuilles de style Bilans et Documentaire avec les tokens partagés NOVACAB.
- Archivage de 22 tests historiques LCB-FT / Maintien dont les interfaces ne sont plus présentes dans le catalogue actif ; les tests de blocage des routes restent actifs.

- Les routes historiques `lcbft` et `maintien` sont maintenant redirigées vers la vue d'ensemble, comme les anciennes routes `billing` et `collections`.
- Les tests UI de NOVACAB Temps vérifient les règles CSS effectives sans dépendre d'anciens commentaires ou d'espacements de formatage.
- Le `package-lock.json` ne référence plus l'ancien workspace retiré `apps/novacab-entree-mission`.
- Version racine synchronisée sur `0.8.191`.

## Préparation GitHub

- Ajout d'une CI GitHub Actions : `npm ci`, `npm audit --audit-level=high`, `npm run test:all`, puis `npm run build:all`.
- Ajout de Dependabot hebdomadaire et de `SECURITY.md`.

- Ajout d'une CI GitHub Actions en lecture seule : installation reproductible, tests complets, audit npm et build unifié.
- Ajout d'une configuration Dependabot hebdomadaire pour les dépendances npm.
- Ajout de consignes de sécurité pour les secrets et les déploiements.

## Audit Supabase distant (lecture seule)

- Aucun problème de sévérité critique signalé.
- Protection des mots de passe compromis désactivée.
- 135 fonctions `SECURITY DEFINER` exécutables par `authenticated`, aucune par `anon`.
- 11 tables RLS sans politique, sans privilège direct de lecture/écriture pour `anon` ou `authenticated`.
- 240 versions de migrations présentes dans l'historique distant ; réconciliation avec les fichiers locaux requise.

## Limites connues

- Les suites Process et Compta comportent encore des tests en échec, notamment des tests statiques qui pointent vers des composants déplacés. Ils ne sont pas neutralisés.
- La compilation Vite n'a pas pu être exécutée dans l'environnement de travail, car l'installation des dépendances npm n'a pas abouti.
- Aucune migration Supabase n'a été exécutée.
- Aucun dépôt GitHub n'était accessible dans cette session. Le projet Supabase distant a été contrôlé en lecture seule.
