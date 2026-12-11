# Novacab Compta 0.6.84 — Correction de l'import de complétude

- Correction de `ReferenceError: completeness is not defined` dans `PortfolioPage` : ajout de l'import explicite depuis `src/clients/clientProfile.js`.
- Aucun changement de calcul, de données ou de règle métier.
- Les catégories de révision restent Achats, Ventes, Banque et Salaires ; le panneau latéral reste inchangé.
