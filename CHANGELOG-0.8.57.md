# Version 0.8.57 — Organisation interne et moteur AGE / AGO partagé

## Gestion documentaire
- Les comptes rendus de réunion restent exclusivement des fiches de classement avec PDF, sans éditeur de texte.
- Ajout d’un thème de réunion (équipe, production, fiscalité, juridique, social, organisation, autre), d’une recherche et de filtres.
- Dépôt PDF avec nettoyage de la fiche en cas d’échec de transfert ou de rattachement du fichier.

## Suivi Avis
- Affectation des actions fiscales à un collaborateur actif du portefeuille.
- Réaffectation et désaffectation depuis la fiche action.
- Annuaire chargé uniquement pour les profils disposant de la gestion complète du portefeuille ; croisement des RPC de référence et des membres actifs.
- L’écriture reste réalisée par la RPC sécurisée existante, qui valide le rôle et l’appartenance au portefeuille.

## AGE / AGO
- Centralisation des règles AGE / AGO et des indicateurs de suivi dans `@novacab/annual-filings`.
- Process et Compta utilisent désormais le même moteur de règles et de métriques ; les adaptateurs locaux ne conservent que la résolution des affectations propres à chaque application.
- Conservation du workflow de validation à quatre yeux et des règles historiques.

## Vérifications
- `npm run test:all` : 1 447 tests réussis, 1 ignoré, aucun échec.
- Vérification syntaxique TypeScript/JSX effectuée sur les composants modifiés.
- Build Vite non exécuté : les dépendances npm ne sont pas présentes dans l’environnement de travail.
