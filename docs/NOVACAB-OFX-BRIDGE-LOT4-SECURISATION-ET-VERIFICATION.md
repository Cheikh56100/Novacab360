# NOVACAB 360 — OFX Bridge — Lot 4

Date : 16 décembre 2026  
Version de travail : 0.8.52

## Objectif

Fiabiliser le démarrage de l'interface OFX Bridge derrière la session NOVACAB centrale et vérifier l'état réel du schéma OFX sur le projet Supabase central.

## Correctif livré

Le bundle JavaScript OFX Bridge n'est plus déclaré directement dans `index.html`. `access-guard.js` effectue d'abord les contrôles de session et d'habilitation, puis injecte le module applicatif uniquement après validation réussie.

Cela supprime la course précédente dans laquelle le module `type=module` pouvait commencer à s'exécuter pendant que les appels réseau de contrôle d'accès étaient encore en cours.

Les contrôles réalisés par le garde restent :
- session Supabase centrale valide ;
- profil `team` existant et actif ;
- rôle `super_admin` ou rattachement à un cabinet ;
- logiciel `ofx-bridge` actif et lifecycle `available` ;
- droit du cabinet activé ;
- absence d'un override individuel désactivant l'accès.

## Vérifications Supabase centrales

Projet contrôlé : `ybewryneaksqhtlagvxk`.

- PostgreSQL : 17.6.
- Les trois tables OFX attendues existent : `ofx_bridge_profiles`, `ofx_bridge_conversions`, `ofx_bridge_transactions`.
- RLS activée sur les trois tables.
- Six policies présentes : une sur les profils, une sur les conversions, quatre sur les transactions.
- Aucun privilège de table accordé à `anon` sur ces trois tables.
- Les droits `authenticated` sont présents sur les opérations prévues, avec les policies propriétaires correspondantes.
- Aucune migration ni modification de données n'a été appliquée pendant ce lot.

## Tests

- Portail : 10/10 réussis après le correctif.
- Core : 84/84 réussis.
- UI : 2/2 réussis.
- Auto-Saisie : 44/44 réussis.
- Total des tests exécutés avec succès : 140.

Les tests Process et Compta n'ont pas été relancés dans ce lot.

## Limites non levées

1. Le build unifié n'a pas pu être validé : les dépendances ne sont pas présentes dans cet environnement et `npm install --no-audit --no-fund` a expiré après plusieurs minutes. Le cache npm local est vide. Il ne faut donc pas considérer `dist/` comme reconstruit.
2. Le garde est une barrière d'interface côté navigateur. Les fichiers statiques de `/ofx-bridge/` restent téléchargeables directement si leur URL est connue. Les données Supabase restent protégées par RLS ; ce garde ne constitue pas une protection serveur des assets.
3. Le SSO et les parcours autorisé/refusé doivent encore être testés dans Edge sur le domaine de déploiement réel.
4. Le raccordement fonctionnel de l'historique des conversions dans le bundle compilé n'a pas été modifié : le code source React/Vite d'origine d'OFX Bridge n'est pas disponible dans les archives analysées.

## Sécurité et périmètre

- Aucune clé `service_role` n'est utilisée côté navigateur.
- L'ancien projet Supabase OFX n'a pas été modifié.
- Aucun coût ni nouveau service n'a été engagé.
- Aucun changement n'a été fait sur les 208 tables métier historiques.
