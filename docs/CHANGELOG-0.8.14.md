# NOVACAB 360 — Version 0.8.14

## Suivi Avis natif — première tranche

Le module Suivi Avis est accessible depuis NOVACAB Process. Il importe localement les exports JSON produits par l'extension existante, contrôle leur structure, rapproche les dossiers par SIREN et présente les indicateurs fiscaux et les échéances.

Aucune API externe, aucun envoi réseau, aucune persistance Supabase ou navigateur ne sont ajoutés dans cette tranche. L'extension de collecte continue de lire les informations depuis la session utilisateur impots.gouv, sans modifier le portail fiscal.

Voir `docs/PHASE-11-SUIVI-AVIS.md`.
