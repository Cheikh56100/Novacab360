# NOVACAB 360 — Phase 14 : harmonisation visuelle des cinq familles d’écrans

Version du monorepo : **0.8.26**

## Objectif

Étendre l’identité visuelle de NOVACAB Process à l’ensemble des écrans de Process et Compta, sans modifier les parcours, les règles métier, les droits, les requêtes ou les données.

## Périmètre réalisé

Le socle partagé `packages/ui/src/novacab-visual-system.css` couvre désormais cinq familles :

1. **Navigation et en-têtes** : menu latéral, état sélectionné, barre supérieure, recherche, profil et marges de page.
2. **Tableaux et répertoires** : conteneurs de tableaux, en-têtes, lignes, survol, listes et onglets des répertoires.
3. **Fiches et formulaires** : surfaces des fiches, libellés, champs, focus, boutons et états désactivés.
4. **Tableaux de bord** : cartes KPI, indicateurs, panneaux et grilles responsives.
5. **Fenêtres et notifications** : arrière-plans modaux, dialogues, popovers, notifications et centre POP.

## Principes de mise en œuvre

- Couche CSS additive importée par Process et Compta.
- Conservation de l’identité Process : bleu ardoise, surfaces claires, DM Sans et Manrope.
- Aucun composant métier ou parcours fonctionnel remplacé.
- Aucun changement de schéma, migration, fonction Supabase ou politique RLS.
- Adaptation mobile et styles d’impression communs.
- Les composants gardent leurs classes historiques pour limiter les risques de régression.

## Validation

| Suite | Tests réussis | Échecs | Ignorés |
|---|---:|---:|---:|
| CORE | 82 | 0 | 0 |
| Process | 772 | 0 | 1 |
| Compta | 324 | 0 | 0 |
| Portail | 5 | 0 | 0 |
| Design System | 4 | 0 | 0 |
| **Total** | **1 187** | **0** | **1** |

Le contrôle `node --check scripts/build-unified.mjs` passe. Le build Vite unifié n’a pas été exécuté dans l’environnement de préparation : l’installation npm a expiré avant la fin. Il reste à exécuter sur le poste de développement avec `npm install` puis `npm run build:unified`.

## Hors périmètre

Aucun déploiement GitHub/Netlify et aucune modification Supabase n’ont été réalisés. La validation visuelle dans un navigateur connecté aux données réelles reste à effectuer en préproduction.
