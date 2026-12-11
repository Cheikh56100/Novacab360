# NOVACAB 360 v0.8.27 — Correctif identité visuelle

## Problème corrigé
Le socle CSS partagé de la v0.8.26 imposait un fond blanc à `.sidebar` et un état sélectionné gris clair à `.nav-item.selected`. Ces règles écrasaient les identités navy/cyan déjà présentes dans les applications.

## Correction
- Suppression des règles partagées qui repeignaient la sidebar, les libellés de navigation et l'élément actif.
- NOVACAB Process retrouve son dégradé navy historique (`#061a36` → `#082c50` → `#063b68`) et son actif bleu cyan (`#0788d6` → `#06a9ef`).
- NOVACAB Compta conserve ses `brand-overrides.css` navy/cyan.
- Les autres harmonisations des cinq familles (tableaux, fiches, formulaires, KPI, modales et notifications) restent en place.
- Aucun changement fonctionnel, métier, d'autorisation ou Supabase.

## Tests
Ajout d'un test de non-régression qui vérifie que le socle partagé ne repeint pas les sidebars et que les deux applications conservent leurs règles navy.
