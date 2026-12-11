# Novacab Compta 0.6.75 — Unification stricte du module Budgets

- Novacab Compta reprend les fichiers du module Budgets de Novacab Process 0.6.243 : `StrategicDashboard.jsx`, `BudgetDataPanel.jsx`, `indicators.css` et `budgetExports.js`.
- Le module conserve les trois onglets interactifs : « Tableau des budgets », « Exports » et « Indicateurs ».
- La présentation, les composants, les styles, les couleurs, les filtres, les interactions et les exports sont alignés sur Process.
- Le calcul de date locale des exports Excel utilise également le même helper `dateOnly.js` que Process.
- Le parcours Compta reste `Suivi annuel > Budgets` et continue d'utiliser le workspace partagé et la table `process_client_budgets`.
- Aucune modification de schéma Supabase, de politique RLS, de données budgétaires ou du code Novacab Process.
- L'ancienne page budgétaire simplifiée reste présente dans l'archive comme code historique, mais n'est pas utilisée par le parcours Budgets.
