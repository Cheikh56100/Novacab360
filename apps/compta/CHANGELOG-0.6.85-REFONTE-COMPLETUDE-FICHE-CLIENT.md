# Novacab Compta 0.6.85 — Refonte de la complétude de la fiche client

- Repositionnement du pourcentage dans un encart dédié à droite du bandeau entreprise.
- Présentation du pourcentage en grand, avec une barre de progression lisible et un libellé de niveau.
- Couleurs cohérentes avec les seuils : vert à partir de 80 %, orange de 40 à 79 %, rouge sous 40 %.
- Classes CSS spécifiques à la fiche client pour éviter les collisions avec les styles globaux du répertoire.
- Adaptation responsive : encart pleine largeur sur petit écran.
- Le calcul `completeness()` et ses règles métier sont inchangés.
