# NOVACAB 360 — Séparation Suivi AGO / Suivi Avis — Lot 1

## Décision d'architecture

Deux logiciels indépendants sont ajoutés au catalogue NOVACAB 360 :
- `suivi-ago`, route `/suivi-ago/` ;
- `suivi-avis`, route `/suivi-avis/`.

Ils partagent l'authentification Supabase, le référentiel clients et les habilitations du portail, mais possèdent leurs propres points d'entrée, navigation et interfaces. Ils sont regroupés dans la famille `gestion-juridique`.

## Identité visuelle

- Socle commun NOVACAB : bleu nuit, fonds clairs, typographie DM Sans / Manrope, cartes sobres et rayons cohérents.
- Suivi AGO : accent turquoise, orientation calendrier, assemblées, PV, décisions et dépôts au greffe.
- Suivi Avis : accent or, orientation fiscale, avis, créances, AMR, actions et rapprochement SIREN.

## Reprise fonctionnelle

- Suivi AGO réutilise le composant de production `AgeAgoPage` de Process et sa logique de règles, métriques, validation, exports et table `pilotage_ago_records`. Le menu AGO a été retiré de Process et Compta ; les anciennes routes redirigent vers le nouveau logiciel.
- Suivi Avis utilise le moteur `@novacab/tax-notices` et la persistance déjà existante `novacab_tax_notice_imports` / `novacab_tax_notice_records`, ainsi que la RPC `pilotage_import_tax_notices`. Aucun second référentiel de données fiscales n'est conservé.

## Sécurité et droits

- Les deux logiciels sont déclarés `available` dans le catalogue et accordés au portefeuille `axe`.
- Les applications contrôlent l'habilitation cabinet et l'override individuel avant d'afficher les données.
- La RPC d'import Suivi Avis est enveloppée par une vérification serveur de `private.novacab_has_software_access('suivi-avis')` ; l'ancienne fonction interne n'est plus exécutable par les rôles publics/authenticated.
- La persistance détaillée existante Suivi Avis conserve ses contrôles de périmètre dossier. Les PDF CFE restent dans le bucket privé déjà prévu. Les RPC d’import, d’affectation/commentaire des actions et de suppression d’import vérifient également l’habilitation logicielle côté serveur. Les politiques RLS de `pilotage_ago_records` vérifient désormais l’habilitation Suivi AGO en plus du périmètre dossier.

## Limites du lot

- Le build Vite n'a pas encore été exécuté dans cet environnement : aucune dépendance `node_modules` n'est présente et le registre npm avait précédemment renvoyé `EAI_AGAIN`.
- La nouvelle interface Suivi Avis fournit l'import JSON, les indicateurs, le rapprochement et la liste des dossiers. Les vues détaillées des actions, commentaires, affectations et documents PDF doivent être raccordées aux RPC/workflows existants dans le lot suivant.
- Le test de session réelle Edge et la recette visuelle sur déploiement restent à faire.
- Les données historiques ne sont pas supprimées ni réécrites.
