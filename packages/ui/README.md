# @novacab/ui

Socle visuel partagé de NOVACAB 360 — identité **Snow**.

## Identité

Gris neutres légèrement verts (`#26312f` texte, `#63706b` secondaire, `#e7ece9` bordures, `#f7f8f8` fond), surfaces blanches, accent turquoise discret `#4b968b`. **Aucun bleu** : ni marine, ni cyan, ni ardoise bleutée.

## Feuille de style

`src/novacab-snow-system.css` est chargée en dernier par Process, Compta, Suivi Avis, Temps et Facturation. Elle impose le menu latéral clair, la connexion claire, les bannières anthracite plates, les boutons et focus turquoise, et neutralise les anciens dégradés.

`src/novacab-visual-system.css` est conservée pour référence historique ; ses couleurs ont été alignées sur Snow.

## Règle

Toute nouvelle couleur doit venir des tokens `--nc-*`. Le test `npm run test:ui` échoue si un bleu réapparaît dans les feuilles de style.

## Coque commune (0.8.94)

`src/novacab-shell.js` + `src/novacab-comfort.css` : sélecteur d'applications, titres et icônes d'onglet, récents/favoris, recherche Ctrl+K, mémoire des filtres, états de chargement et états vides. Importés en dernier dans chaque `main.jsx`. Aucune couleur de marque : tout vient des variables `--nc-*`.
