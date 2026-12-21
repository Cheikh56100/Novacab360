# NOVACAB Facturation 0.8.133 — Modèle AXE et pièces jointes au grand livre

## Référence visuelle
Le PDF fourni par l'utilisateur (`NOVACAB Facturation.pdf`, page 1) est maintenant la référence du rendu groupé :
- logo AXE Experts en haut à gauche ;
- bleu AXE, fond blanc, typographie et proportions proches du document de référence ;
- bloc client à droite, référence/date/code client ;
- lignes regroupées par famille et période, tableau TVA, conditions, totaux et mentions ;
- pied de page avec les informations légales et coordonnées.

Le logo AXE a été extrait du PDF de référence et ajouté comme ressource de secours dans `public/axe-experts-logo-reference.png`. Quand un logo est présent dans le snapshot société d'une facture, son URL signée Supabase est prioritaire.

## Grand livre PDF
- Le grand livre exporté comprend désormais les factures justificatives en annexes à la suite de l'état.
- Les références dans le tableau du grand livre renvoient vers la page de la facture correspondante.
- Les annexes reprennent le même modèle AXE que les factures exportées séparément.

## Interface
- Indicateurs du grand livre remis en cartes KPI lisibles.
- Actions « Voir PDF » modernisées, alignées sur les boutons NOVACAB.

## Vérifications
- `npm run test:facturation` : 42 tests réussis, 0 échec.
- Archive contrôlée.
- Build Vite non exécuté : Vite et `node_modules` absents de l'environnement.
- Aucune migration Supabase nécessaire.
