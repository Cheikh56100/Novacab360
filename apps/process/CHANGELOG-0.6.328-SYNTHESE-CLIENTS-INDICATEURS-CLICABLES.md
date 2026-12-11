# Novacab Process 0.6.328 — Synthèse clients : indicateurs interactifs

- Les indicateurs de la Synthèse clients sont désormais des boutons accessibles au clavier.
- Au clic, la liste des dossiers se filtre sur le risque élevé, la vigilance, la dégradation, les évaluations à compléter, les situations satisfaisantes ou les dossiers évalués.
- Ajout du nombre de dossiers affichés, d'une recherche client/CDM/code et d'une remise à zéro des filtres.
- Le compteur de dossiers en en-tête permet de réafficher tous les clients et d'effacer la recherche.
- Conservation du barème existant (85 % factuel / 15 % appréciation CDM), de la fiche détaillée, des facteurs de risque et des plans d'action.
- Aucun changement Compta, SQL, RLS ou Supabase.

## Vérifications

- Tests Node : 729 réussis, 0 échec, 1 ignoré.
- Transpilation TypeScript du JSX : 0 diagnostic syntaxique.
- Build Vite complet non exécuté dans cet environnement (dépendances locales non installées).
