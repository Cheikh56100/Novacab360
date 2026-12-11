# Novacab 0.6.300 — Correctif syntaxe rapport PDF

Correction de la syntaxe JavaScript du rapport PDF : expressions régulières de séparation des paragraphes et remplacement des retours à la ligne réparés dans le panneau des problématiques. Tests : 684 réussis, 1 ignoré.

Les expressions ont été corrigées dans `src/ProblematicsPanel.jsx`. Le build Vite n’a pas été exécuté dans cet environnement car les dépendances locales ne contiennent pas le binaire Vite.
