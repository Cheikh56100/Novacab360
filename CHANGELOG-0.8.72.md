# NOVACAB 360 — 0.8.72

## Harmonisation Snow : suppression complète du bleu

- Toutes les feuilles de style et composants des applications (Process, Compta, Portail, Suivi AGO, Suivi Avis, Temps, Facturation) et des paquets partagés ont été recolorés : bleus marine, ardoise, cyan et teintes bleutées remplacés par les gris Snow ; accents francs remplacés par le turquoise discret `#4b968b`.
- Socle `packages/ui/src/novacab-snow-system.css` complété : menu latéral blanc identique partout, connexion claire sans panneau marine, bannières à dégradé converties en aplat anthracite, boutons/onglets/badges sans bleu.
- CSS des extensions (Suivi AGO, Suivi Avis, Auto-Saisie) recolorées de la même façon (hors Leaflet).
- Tests UI réécrits pour contrôler Snow et interdire le retour de bleu ; trois tests existants alignés sur les nouvelles valeurs.

## Limites

- Non recoloré : bundle précompilé `apps/portal/public/ofx-bridge/assets/*.css`, couleurs dans le JavaScript des extensions (cartes/marqueurs) et Leaflet.
- Build Vite et rendu navigateur non vérifiés dans cet environnement : à contrôler visuellement en préproduction.

## Correctif lisibilité (0.8.72b)

- Audit automatique des contrastes : 676 couples texte/fond et 735 gris moyens relevés au minimum WCAG 4,5:1 (texte assombri sur fond clair, éclairci sur fond sombre).
- Variables globales `--muted`, `--faint`, `--text-2` renforcées ; placeholders et en-têtes de tableaux plus foncés.
- Menu latéral blanc : libellés, icônes et sous-titres en gris foncé lisible.
- Bannières anthracite : tout le texte intérieur forcé en clair.

## Palette retenue : Greige chaud (0.8.72c)

- Fond de page `#e8e5df`, cartes et menu `#fffefb`, bordures `#d9d4cc`, texte `#2a2723`, secondaire `#5c564e`.
- Accent bleu doux `#4a6fa5` (survol `#3a5a8a`, sélection du menu `#e6ecf5`) à la place du turquoise.
- Tous les gris verdâtres convertis en gris chauds ; blancs de fond remplacés par `#fffefb`.
- Contrastes revérifiés sur le nouveau fond. Le test UI interdit désormais le bleu vif ou marine hors de la famille d’accent.
