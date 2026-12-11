# NOVACAB 360 — Phase 1 : extraction des services CORE

Version du monorepo : **0.2.0**.

## Services extraits et utilisés par Process et Compta

| Package | Responsabilité | Source initiale | Statut |
|---|---|---|---|
| `@novacab/database` | Résolution des variables publiques Supabase et création du client partagé | `src/supabase.js` des deux applications | Extrait, façades conservées |
| `@novacab/auth` | Initialisation de session et abonnement aux changements d'authentification | `main.jsx` des deux applications | Extrait, règles métier locales conservées |
| `@novacab/permissions` | Rôles, accès portefeuille et filtrage des dossiers | `src/dossierAccess.js`, identique dans les deux applications | Extrait à l'identique |
| `@novacab/tasks` | Mapping et dépôt des tâches partagées | `sharedTasksMapping.js` identique et dépôts avec seule différence `source` | Extrait, source paramétrée |

Les applications conservent leurs chemins historiques sous forme de façades : cela évite de réécrire tous les imports d'un seul coup.

## Différences métier volontairement conservées

- Process conserve le parcours d'invitation par plateforme et le traitement de `PASSWORD_RECOVERY`.
- Compta conserve son initialisation de session plus simple.
- Les événements de tâches sont toujours marqués `source: process` ou `source: compta`.
- Les fonctions de profil client et de création client ne sont pas encore mutualisées : les versions divergent et doivent être arbitrées avant extraction.
- Les composants visuels de notifications ne sont pas encore déplacés : leur identité de contenu est établie, mais leur dépendance aux styles et aux props doit être caractérisée avant mutualisation.

## Tests exécutés

| Suite | Résultat |
|---|---:|
| Tests CORE | 10 réussis / 10 |
| Tests Compta | 312 réussis / 312 |
| Tests Process | 751 réussis / 751, 1 test ignoré |
| Build Process | Non exécuté : dépendances npm absentes (`vite: not found`) |
| Build Compta | Non exécuté : dépendances npm absentes (`vite: not found`) |

La tentative `npm install` dans l'environnement de travail a expiré avant installation. Les tests Node qui ne nécessitent pas Vite ou React ont été exécutés. Il faut donc effectuer `npm install` depuis la racine dans l'environnement de développement avant de lancer les builds.

## Commandes à exécuter après installation

```bash
npm install
npm run test:all
npm run build:process
npm run build:compta
```

## Sécurité et périmètre

- Aucune migration SQL n'a été créée, déplacée ou exécutée.
- Aucun déploiement Supabase n'a été effectué.
- Aucune donnée distante n'a été modifiée.
- La clé utilisée dans le client est la clé publique anon historique ; aucune clé `service_role` n'est ajoutée au navigateur.
- L'extraction du helper de session ne constitue pas encore le SSO entre domaines du futur portail.
- Les contrôles d'accès doivent rester imposés côté serveur via RLS et fonctions sécurisées ; le filtre JavaScript n'est qu'un filtrage d'interface.
