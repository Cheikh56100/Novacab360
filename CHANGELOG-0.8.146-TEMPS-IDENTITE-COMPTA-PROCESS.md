# NOVACAB 360 — 0.8.146

## NOVACAB Temps reprend l'identité visuelle de NOVACAB Compta et Process
- Temps charge la même pile de feuilles, dans le même ordre, que NOVACAB Process (distribution, base, design-system, brand, layout, puis le socle de marque commun).
- Les couleurs de Temps viennent uniquement des jetons partagés : aucune couleur propre à l'application.
- Suppression des couches de couleurs propres à Temps (coque noire monochrome, bloc 0.8.145, marques 0.8.100) et de l'import Inter : la typographie est celle du socle commun (DM Sans / Manrope).
- Barre latérale : les entrées de navigation utilisent la classe commune `.nav-item`, comme Compta et Process (la classe `.side-active` était recolorée par le thème partagé).
- Conservés : structure de la mise en page, barre latérale compacte au survol, surfaces claires, cartes blanches, bordures fines.
- Aucun changement fonctionnel aux saisies, missions, rapports, droits ou données.

## Vérification
- Compilation esbuild sans erreur : JSX de Temps et toutes les feuilles de la pile.
- Contrôle visuel à faire dans le navigateur (1440 px, 1024 px, 390 px), comparaison côte à côte avec Compta et Process.
