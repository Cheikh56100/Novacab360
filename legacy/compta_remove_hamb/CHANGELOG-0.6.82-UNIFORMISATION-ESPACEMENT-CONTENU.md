# Novacab Compta 0.6.82 — Uniformisation de l'espacement menu / contenu

- Tous les écrans sont désormais alignés à gauche, au plus près du menu latéral, avec la même marge (`--page-gutter` : 28 px, réduite sur tablette et mobile), comme dans Novacab Process 0.6.258.
- Suppression du centrage automatique du conteneur global `.content-wrap` (largeur max 1600 px).
- Suivi documents clients et Passerelle EBICS n'imposent plus leur propre largeur maximale centrée.
- Barre supérieure alignée sur la même marge que le contenu.
- Nouvelle feuille de style : `src/layout-uniform.css`, chargée en dernier.
- Aucune règle métier, donnée ou objet Supabase modifié.
