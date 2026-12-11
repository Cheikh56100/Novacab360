# NOVACAB 360 — Changelog 0.8.4

## Mutualisation CORE

- Centralisation de la règle de profil donnant accès à l’intégralité du portefeuille dans `@novacab/permissions` via `hasFullDossierAccess(member)`.
- Process et Compta consomment désormais cette même règle depuis le package CORE.
- Les filtres d’affectation et les modes de consultation propres à chaque application restent séparés : aucune fusion implicite de leurs règles métier.
- Ajout d’un test unitaire couvrant les profils direction, administration et collaborateur.

## Contrôles

- Tests CORE : 22 réussis, 0 échec.
- Tests Process : suite complète réussie (1 test ignoré).
- Tests Compta : 320 réussis, 0 échec.
- Aucun déploiement applicatif réalisé ; cette livraison concerne le code source.
- Les builds Vite ne sont pas déclarés comme validés dans cette version.

## Points conservés volontairement

- Les différences de création de dossier, de facturation et d’affectation entre Process et Compta ne sont pas fusionnées sans arbitrage métier.
- La mutualisation du contrôle de profil ne remplace jamais les contrôles RLS Supabase.
