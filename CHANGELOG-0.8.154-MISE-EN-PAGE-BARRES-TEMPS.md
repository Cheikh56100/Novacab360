# NOVACAB 360 — 0.8.154

## NOVACAB Temps : correction de la mise en page
- Le socle partagé déclarait le conteneur d'application en flex et la barre latérale en position fixe. Temps se retrouvait avec la barre supérieure et la navigation côte à côte, d'où le décalage visible à l'écran.
- Temps reprend un empilement normal : barre supérieure pleine largeur, navigation à gauche. La barre latérale compacte (icônes, déploiement au survol) est conservée.

## Barre supérieure au format NOVACAB Temps
- Suivi AGO, Suivi Avis et NOVACAB Facturation : barre blanche de 74 px, marges et alignement identiques à Temps, texte sombre.
- Suivi AGO et Suivi Avis n'ont pas de navigation latérale (écran unique) : seule la barre est alignée.
- NOVACAB Facturation : la navigation reste dans la barre supérieure (`fact-nav`), comme aujourd'hui.

## Vérifications
- Tests : Temps 20/20, Suivi AGO 3/3, Suivi Avis 9/9, Facturation (suites billing).
- Feuilles compilées sans erreur.
- Recette visuelle navigateur à effectuer sur Temps (1440, 1024 et 390 px).
