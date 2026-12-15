# Novacab Process 0.6.258 — Uniformisation de l'espacement menu / contenu

- Tous les écrans sont désormais alignés à gauche, au plus près du menu latéral, avec la même marge (`--page-gutter` : 28 px, réduite sur tablette et mobile).
- Suppression du centrage automatique du conteneur global `.content-wrap` (largeur max 1440 px).
- Planning & Échéances (1200 px), Applications connectées (1180 px), Plateforme (1440 px), Suivi documents clients (1600 px) et Passerelle EBICS (1440 px) n'imposent plus leur propre largeur maximale : ils occupent toute la largeur utile.
- Barre supérieure et pied de page alignés sur la même marge que le contenu.
- Nouvelle feuille de style : `src/layout-uniform.css`, chargée en dernier.
- Aucune règle métier, donnée ou objet Supabase modifié.
