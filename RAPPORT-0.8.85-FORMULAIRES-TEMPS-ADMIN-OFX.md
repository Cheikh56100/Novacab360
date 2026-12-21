# NOVACAB 0.8.85 — Formulaires Temps, administration et OFX Bridge

## Travaux réalisés

### NOVACAB Temps
- Champs de saisie plus hauts et plus lisibles.
- États de focus clavier clairement visibles.
- Cases à cocher avec zone tactile plus confortable.
- Fenêtres de saisie et de déclaration d'absence adaptées aux petits écrans sous forme de panneau inférieur.
- Actions principales plus faciles à atteindre sur mobile.

### Portail NOVACAB — Administration
- Formulaire d'invitation des collaborateurs réorganisé en grille responsive.
- Libellés, champs et sélecteurs plus lisibles.
- Bouton d'invitation dimensionné pour le tactile sur mobile.
- Styles limités à `.platform-invite-form` afin de ne pas modifier les autres formulaires administratifs.

### OFX Bridge
- Le code de l'application est livré ici sous forme de bundle statique dans `apps/portal/public/ofx-bridge`.
- Harmonisation des champs, listes, zones de texte, focus clavier et cases à cocher avec une surface claire et un accent turquoise discret.
- Aucun changement au moteur d'import OFX, au parseur, au worker ou au JavaScript compilé.

## Préservation fonctionnelle
- Changements limités aux feuilles de style, aux tests statiques associés, au changelog et à la version racine.
- Aucun changement des validations, règles de calcul, sauvegardes, appels Supabase, permissions ou schémas de données.
- La branche principale n'est pas modifiée.

## Vérifications effectuées
- `apps/novacab-temps/tests/*.test.js` : 11 tests réussis.
- `packages/ui/tests/time-admin-form-presentation.test.js` : 4 tests réussis.
- Total ciblé : **15 tests réussis, 0 échec**.
- Contrôle d'équilibre des accolades CSS : réussi sur les trois feuilles modifiées.
- Un test plus large portal + UI (76 tests) a donné 74 réussites et 2 échecs dans `apps/portal/tests/independent-apps.test.js`, sur des attentes de chargement CSS de l'entrée du portail et du Process. Ces fichiers d'entrée n'ont pas été modifiés dans ce lot ; ces échecs sont hors périmètre des modifications 0.8.85.
- Builds Vite non exécutés : les dépendances `node_modules` ne sont pas présentes dans l'archive extraite.
- Contrôle visuel navigateur non exécuté dans cet environnement.

## Limites connues
- OFX Bridge est livré en bundle compilé : les changements de ce lot sont donc des surcharges CSS uniquement. Une refonte plus profonde de ses formulaires nécessitera les sources de développement d'origine.
