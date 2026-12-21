# NOVACAB 360 — Version 0.8.76

## Identité visuelle bleue unifiée
- Retour à une palette bleue commune sur le portail et les applications NOVACAB Compta, Process, Suivi AGO, Suivi Avis, Facturation et Saisie des temps.
- Ajout d’un socle partagé `novacab-blue-brand.css` : bleu principal `#3F5D8C`, bleu nuit `#203B5D`, bleu clair `#EAF0F7`.
- Harmonisation des boutons principaux, états actifs, liens, focus des formulaires et accents des composants.
- Harmonisation des extensions Auto-Saisie, Suivi AGO et Suivi Avis.
- Conservation des couleurs fonctionnelles des statuts (vert, orange, rouge) et des fonds clairs.
- Aucun changement des règles métier, des données, de Supabase ou des droits d’accès.

## Vérifications
- Contrôle des imports du nouveau socle graphique dans les points d’entrée des applications.
- Tests de compilation non exécutés : dépendances `node_modules` absentes de l’archive source.
