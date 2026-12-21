# NOVACAB 360 — 0.8.155

Première version vérifiée au rendu réel : chaque application a été construite avec Vite et capturée dans Chromium (1440 px et 390 px). Les données sont simulées (écrans vides) ; l'authentification et la base sont remplacées par des simulations. Les captures sont dans `CAPTURES-0.8.155/`.

## NOVACAB Temps
- Mise en page corrigée : barre supérieure pleine largeur, navigation compacte à gauche (le socle partagé plaçait les deux côte à côte).
- Logo, nom du produit et déconnexion visibles sur mobile (le socle masquait `.brand` sous 720 px).
- Barre blanche (une règle partagée la rendait transparente) ; sous-titre et bouton de déconnexion lisibles.

## Suivi AGO et Suivi Avis
- Barre blanche au format Temps (74 px), texte sombre, déconnexion lisible.
- Libellé du bandeau (« ESPACE JURIDIQUE », « GESTION FISCALE ») en bleu foncé : une règle partagée du bandeau sombre l'emportait.
- Suivi Avis : bouton d'import (`label.notice-upload`) au bleu de marque.
- Mobile : la barre de Suivi AGO s'adapte à sa hauteur au lieu de déborder.

## NOVACAB Facturation
- Barre blanche sur toute la largeur, navigation sous elle (74 px) : elle se chevauchait avant.
- Un seul logo : le socle ajoutait un monogramme (`::before`) en plus du logo du balisage.
- Bouton principal au bleu de marque ; champs en police commune (DM Sans).
- « Mon cabinet » et déconnexion lisibles ; sur mobile, libellés masqués pour éviter le chevauchement.

## Limites
- Écrans vides : les listes, tableaux et formulaires avec données ne sont pas vérifiés.
- Les règles partagées sont redéfinies par des feuilles chargées après les applications ; les corrections locales utilisent une spécificité supérieure, mais la source du conflit reste dans le socle. À traiter dans une consolidation du thème partagé.
- Compta et Process n'ont pas été recapturées dans cette version.

## Vérifications
- Tests : Temps 20/20, Suivi AGO 3/3, Suivi Avis 9/9, Facturation 43/43.
- Feuilles modifiées compilées ; builds Vite de Temps, AGO, Avis et Facturation réussis (avec simulations).
