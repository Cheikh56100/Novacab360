# NOVACAB — contrôle identité A — 0.8.99

## Corrections appliquées
- Harmonisation des couleurs Compta vers bleu nuit / turquoise, y compris navigation, états actifs, boutons et connexion.
- Harmonisation du bandeau, de l'en-tête et du bouton principal de Suivi AGO.
- Ajout des adaptations mobiles manquantes à Suivi AGO (en-tête, navigation d'actions, bandeau, formulaire de connexion).
- Harmonisation du bandeau Budget de Process avec le dégradé NOVACAB A.
- Conservation des surfaces claires et bordures du planning Process ; rétablissement du fond clair explicite du formulaire.
- Uniformisation de la couleur de thème navigateur (#102b49) sur les sept applications.
- Vérification statique des sept applications : chargement du système partagé, favicon N, thème navigateur et règles responsive.
- Les sept fichiers SVG du symbole N sont strictement identiques.

## Vérifications
- `npm run test:all` : 756 réussis, 0 échec, 1 ignoré (757 tests).
- Audit statique des sept applications : réussi.
- Intégrité de l'archive ZIP : vérifiée après création.

## Limites
- Les builds Vite des sept applications n'ont pas pu être lancés : `npm ci --ignore-scripts --no-audit --no-fund` n'a pas terminé dans le délai disponible et aucun exécutable Vite n'est présent dans `node_modules/.bin`.
- Pas de contrôle navigateur visuel (desktop/mobile) réalisé dans cet environnement. Les règles responsive ont été vérifiées dans les feuilles de style, pas par simulation réelle.
- Aucun changement Supabase, aucune donnée métier et aucun workflow métier modifiés.
- Livraison indépendante, issue du chantier graphique 0.8.98 ; ne remplace pas la version locale de référence.
