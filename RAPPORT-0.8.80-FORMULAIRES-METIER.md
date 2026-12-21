# Rapport de livraison — NOVACAB 360 0.8.80

## Périmètre

Chantier isolé de reprise des formulaires, construit à partir de la version 0.8.79. La version principale n’est pas modifiée.

## Changements

- `packages/ui/src/novacab-form-system.css` : couverture des formulaires historiques Process/Compta, Temps, Suivi Avis et portail ; styles homogènes pour les champs englobants, champs avec icônes, champs larges, focus clavier, états désactivés et disposition mobile.
- Fiches clients Process/Compta : grille de saisie ramenée à deux colonnes confortables sur ordinateur et une colonne sur mobile ; champs de création client agrandis et espacements harmonisés.
- Missions Process/Compta : formulaire de mission aligné sur la grille commune, contrôles plus hauts, champs de tâches harmonisés et passage en une colonne sur mobile.
- `apps/Novacab-suivi-avis-main/src/main.jsx` : libellés explicites ajoutés aux champs de création d’action (intitulé, description, statut, échéance). Les états React, les handlers et la fonction d’enregistrement sont conservés.
- `packages/ui/tests/form-system.test.js` : deux tests ajoutés pour la couverture des composants historiques et les libellés visibles de Suivi Avis.
- Version racine portée à 0.8.80.

## Vérifications

| Périmètre | Résultat |
|---|---:|
| NOVACAB Process | 756 réussis, 1 ignoré |
| NOVACAB Compta | 532 réussis |
| Suivi Avis | 7 réussis |
| Suivi AGO | 1 réussi |
| NOVACAB Temps | 11 réussis |
| UI partagé | 9 réussis |
| Portail | 42 réussis, 2 échecs sur les attentes `snow-refonte.css` / socle Snow |

Les tests du portail et de Facturation échouent chacun sur les mêmes deux assertions Snow qui attendent `snow-refonte.css` et son chargement dans les applications ; ces fichiers de test et les points d’entrée concernés ne font pas partie des modifications de ce lot. Aucun fichier de test du portail n’a été modifié. Les builds Vite et les essais visuels en navigateur ne sont pas qualifiés car `node_modules` n’est pas présent dans cet environnement.

## Hors périmètre

- Aucune migration Supabase et aucune modification de données.
- Aucune modification de la logique métier, des droits ou des routes.
- OFX Bridge reste à reprendre dans un lot séparé, son interface statique étant distincte des sources React recensées ici.
- Aucune intégration dans la version principale.
