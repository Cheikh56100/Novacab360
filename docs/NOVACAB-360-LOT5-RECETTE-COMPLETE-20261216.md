# NOVACAB 360 — Lot 5 : recette complète et état de livraison

Date : 16 décembre 2026  
Version du dépôt : 0.8.52

## 1. Recette automatisée

La commande `npm run test:all` a été exécutée depuis la racine du monorepo et s'est terminée avec le code 0.

| Suite | Tests | Réussis | Échecs | Ignorés |
|---|---:|---:|---:|---:|
| Core | 84 | 84 | 0 | 0 |
| Process | 756 | 755 | 0 | 1 |
| Compta | 531 | 531 | 0 | 0 |
| Portal | 10 | 10 | 0 | 0 |
| UI | 2 | 2 | 0 | 0 |
| Auto-Saisie | 44 | 44 | 0 | 0 |
| **Total** | **1 427** | **1 426** | **0** | **1** |

Le test Process ignoré est un skip explicite du jeu de tests ; aucun test n'a échoué.

## 2. Contrôles Supabase central

Projet contrôlé : `ybewryneaksqhtlagvxk` (`eu-west-1`, PostgreSQL 17.6).

- Les tables `novacab_platform_software`, `novacab_cabinet_software_access`, `novacab_team_software_access`, `team`, `ofx_bridge_profiles`, `ofx_bridge_conversions` et `ofx_bridge_transactions` sont présentes.
- RLS activée sur les trois tables OFX Bridge.
- Six politiques OFX Bridge observées : lecture du profil propriétaire ; CRUD des conversions limité à `auth.uid()` ; lecture, insertion, mise à jour et suppression des transactions via une conversion appartenant à `auth.uid()`.
- Aucun privilège de table `anon` sur les trois tables OFX ; les privilèges nécessaires sont accordés à `authenticated`.
- La table `team` est protégée par la politique `novacab_all_cabinet_team`, limitée au super-admin ou au portefeuille courant.
- Les vérifications ont été effectuées en lecture seule. Aucune migration supplémentaire n'a été appliquée dans ce lot.

## 3. OFX Bridge

Le portail contrôle l'accès logiciel avant d'afficher la carte OFX Bridge. La page statique OFX Bridge attend désormais la vérification de session et des droits avant de charger le bundle applicatif. Le contrôle utilise la clé publique du projet central et le JWT de la session ; aucune clé `service_role` n'est embarquée.

Limite de sécurité connue : le guard navigateur ne constitue pas un contrôle d'accès serveur aux fichiers statiques. Les ressources JS/CSS publiques peuvent être téléchargées directement si leur URL est connue. Les données OFX persistées restent protégées par RLS. Pour une protection stricte des ressources, prévoir un hébergement privé ou une couche serveur authentifiée.

Le SSO réel et les scénarios d'accès refusé doivent encore être validés sur un déploiement Edge avec une session utilisateur réelle. Ils ne peuvent pas être certifiés par les seuls tests unitaires.

## 4. Blocage du build unifié

La commande `npm run build:unified` ne peut pas être certifiée dans cet environnement : le dépôt n'a pas de `node_modules` et ne contient pas de `package-lock.json` racine. Deux tentatives d'installation `npm install --no-audit --no-fund` ont échoué par indisponibilité DNS du registre npm (`EAI_AGAIN registry.npmjs.org`). Aucun cache local ne contient Vite ni `@supabase/supabase-js`.

Aucun lockfile artificiel n'a été généré et aucune dépendance n'a été mise à jour sans accès au registre. Le build doit être relancé sur un poste disposant de l'accès réseau :

```bash
npm install --no-audit --no-fund
npm run build:unified
```

Puis vérifier la présence de `dist/index.html`, `dist/process/index.html`, `dist/compta/index.html`, `dist/ofx-bridge/index.html` et `dist/_redirects`.

## 5. Déploiement et recette manuelle

Aucun accès au compte d'hébergement ni au navigateur Edge local de l'utilisateur n'est disponible dans cette session. Aucun déploiement n'a donc été effectué et aucune recette SSO navigateur ne doit être considérée comme acquise.

Recette à exécuter après build et déploiement :

1. Connexion au portail avec un compte collaborateur actif autorisé à OFX Bridge.
2. Ouverture d'OFX Bridge dans le même onglet et vérification de la session partagée.
3. Vérification du refus si l'habilitation cabinet est désactivée.
4. Vérification du refus si l'override individuel est désactivé.
5. Vérification du refus si le membre est inactif ou absent.
6. Vérification de l'accès super-admin selon la politique produit.
7. Vérification qu'un utilisateur ne peut lire que ses propres conversions et transactions via l'API.

## 6. Périmètre de sûreté

- Aucun flux bancaire réel n'a été traité.
- Aucune écriture comptable MyUnisoft n'a été modifiée.
- Aucun ancien projet Supabase n'a été modifié.
- Aucun secret `service_role` n'a été ajouté au front.
- Aucun coût ou service payant n'a été engagé.

## Conclusion

La recette automatisée du monorepo est verte : 1 426 tests réussis, zéro échec et un test ignoré. Le contrôle SQL OFX central est cohérent avec l'isolation utilisateur attendue. La livraison n'est toutefois pas certifiée production tant que l'installation npm, le build unifié et la recette SSO/Edge sur un environnement déployé n'ont pas été réalisés.
