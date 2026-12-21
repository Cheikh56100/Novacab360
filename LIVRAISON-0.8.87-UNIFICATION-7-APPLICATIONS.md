# NOVACAB 360 — Livraison d'unification 7 applications (0.8.87)

## Base et méthode
- Base officielle utilisée : `Novacab360-main(1).zip` (version source 0.8.41).
- Archive de travail intégrée : code consolidé 0.8.86, superposé sur la base officielle.
- L'archive source originale n'a pas été modifiée.
- Les fonctionnalités AGO ont été retirées du répertoire actif Compta ; Suivi AGO dispose de son application dédiée.
- Les sept espaces applicatifs livrés sont : portail NOVACAB 360, Compta, Process, Suivi AGO, Suivi Avis, NOVACAB Temps et NOVACAB Facturation.
- NOVACAB Facturation couvre factures et encaissements ; aucune fonction de facturation électronique n'est ajoutée à cette application.
- OFX Bridge reste fourni comme bundle statique dans le portail ; son projet source autonome n'est pas inclus dans les archives disponibles.

## Vérifications
- Tests automatisés exécutés après assemblage : 1 565 tests, 1 564 réussis, 1 ignoré, 0 échec (code de sortie 0).
- Intégrité ZIP vérifiée : aucune erreur de compression détectée.
- Le build unifié n'a pas pu être validé dans cet environnement : `vite: not found` (dépendances front-end non installées).
- Aucune migration Supabase distante, aucun déploiement et aucune modification de production n'ont été effectués.

## Limites à traiter avant mise en production
- Installer les dépendances dans un environnement avec accès au registre npm, générer/verrouiller le lockfile racine et exécuter les builds de toutes les applications.
- Effectuer une recette visuelle desktop/mobile et une recette SSO sur une préproduction commune.
- Le contrôle des divergences Process/Compta reste ciblé : ne pas synchroniser leurs fichiers métier en bloc.
- La couche OFX Bridge fournie est compilée/statique ; toute évolution de son code nécessite le dépôt source d'origine.
