# NOVACAB 360 — 0.8.115 : NOVACAB Process reprend intégralement l'identité visuelle de NOVACAB Compta

NOVACAB Process 0.6.340 · NOVACAB Compta 0.6.155 (rendu inchangé)

## Objectif

Supprimer l'identité graphique propre à NOVACAB Process et la remplacer par le système visuel de NOVACAB Compta : typographie, en-têtes, cartes, tableaux, boutons, formulaires, navigation, fenêtres et responsive. Il ne s'agit pas d'un changement de palette. Aucune règle métier, donnée, requête Supabase, permission ni aucun parcours n'est modifié.

## 1. Un seul système de design, partagé

Les feuilles globales de Compta sont déplacées, sans modification, dans `packages/ui/src/novacab-app/` (voir le `README.md` de ce dossier) :

| Nouveau fichier partagé | Ancien emplacement (Compta) |
|---|---|
| `base.css` | `src/styles.css` |
| `design-system.css` | `src/novacab-design-system.css` |
| `brand.css` | `src/brand-overrides.css` |
| `layout.css` | `src/layout-uniform.css` |
| `distribution.css` | fin de `src/missions.css` (panneau « Répartition de mes dossiers ») |

Compta et Process les importent **dans le même ordre**. Le rendu de Compta est **identique au pixel près** avant et après, sur 16 écrans comparés.

Ajouts au thème partagé `novacab-light-theme.css` :
- jetons de statut `--nc-success`, `--nc-warning`, `--nc-danger`, `--nc-info` (+ `-soft`), avec les valeurs déjà utilisées par Compta ;
- le bandeau dégradé est réservé à `.budget-hero`, seul bandeau de ce type dans Compta. Les classes `planning-hero`, `admin-hero`, `dl-hero`, `ch-hero`, `so-hero` et `cd-hero`, qui n'existent que dans Process, en sont retirées.

## 2. Suppression de l'ancienne identité de Process

Couches de rattrapage supprimées :
`process-neutral-theme.css`, `process-compta-reference.css`, `process-all-pages-compta.css`, `planning-compta-alignment.css`, `layout-uniform.css` (Process).

`apps/Novacab-process-main/src/styles.css` ne garde que la mise en page des écrans propres à Process (1 079 sélecteurs sur 1 613) :
- les sélecteurs déjà définis par le socle Compta sont retirés ;
- les règles qui restylaient des composants communs aux deux applications sont retirées (barre latérale compacte à 901 px, ancienne marque, en-têtes de page, fiche client, ancien écran de connexion, ancien pied de page…) ;
- toutes les couleurs en dur sont remplacées par les variables du système partagé.

Feuilles de composants communs (`administration`, `client-creation`, `client-profile`, `indicators`, `procedures`) : elles reprennent la version Compta, complétée uniquement des propriétés de mise en page propres aux écrans Process (largeurs de colonnes, grilles).

Feuilles propres aux modules Process : `lcbft`, `questionnaire`, `reports`, `billing`, `platform`, `api-integrations`, `collaboratorProfitability`, `communications`. Toutes leurs couleurs passent sur les jetons. Les gris chauds, l'ancien turquoise, les bleus ardoise et les dégradés anthracite sont supprimés. Les statuts gardent leur sens, avec les teintes de Compta.

Styles embarqués dans le JSX, extraits en feuilles CSS puis recolorés, avec un minimum de 12 px pour le texte (convention Compta) : Pilotage & Performance, Départ collaborateur, Missions, Inventaire collaborateur, Maintien de mission. Fin de mission et Reprises de dossiers reprennent la feuille embarquée de Compta.

Bilan : le CSS compilé de Process contenait 327 couleurs absentes de Compta. Il en contient 3, toutes des blancs semi-transparents.

## 3. Composants alignés sur Compta (balisage)

- **Barre latérale** : même structure que Compta : marque, pastille produit `.product-tag` (libellé Direction / Mes demandes conservé), avatar cabinet avec icône, classe mobile `sidebar-open`.
- **Connexion** : panneau de marque gauche de Compta (`auth-brand-panel`), avec les textes de Process. Le formulaire et ses parcours (inscription, mot de passe oublié, création du mot de passe) sont inchangés.
- **En-têtes de page** : Planning, Administration & Direction, Pilotage & Performance et Missions utilisent le `.page-heading` de Compta, avec les boutons `primary-button` / `secondary-button`.
- **Vue d'ensemble** : la carte « Dossiers actifs » n'a plus le modificateur `primary`, qui entrait en collision avec la règle des boutons principaux (carte bleue au texte illisible).
- **Planning** : cartes cliquables `stat-card-clickable` de Compta.
- **Création de clients** : barre de liste de Compta (titre, compteur de résultats, recherche avec bouton d'effacement).
- **Pied de page** : composant `.page-footer` de Compta.
- **Mobile** : comme dans Compta, la navigation devient un bandeau horizontal toujours visible. Le bouton de menu de Process est donc masqué, mais conservé dans le code.

## 4. Vérifications

- Tests : core 96/96, Process 768 réussis (1 ignoré, comme avant), Compta 532/532, portail 48/48, auto-saisie 44/44, Suivi Avis 9/9, Suivi AGO 3/3, Temps 20/20, Facturation 54/54, UI 36/37.
  - L'échec UI (« aucun texte de moins de 12 px ») existait déjà avant la refonte. Il porte sur le dossier d'archive `apps/Novacab-compta-main/compta_remove_hamb/`, non modifié.
- Nouveau test permanent `apps/Novacab-process-main/tests/compta-design-system.test.js`. Il vérifie qu'aucune couleur en dur n'apparaît dans les feuilles de Process, que les feuilles communes partent de la version Compta, qu'aucun texte n'est sous 12 px et que les jetons de statut existent.
- Tests réécrits parce qu'ils imposaient l'ancienne architecture, par exemple le dégradé `#102b49` ou les couches de rattrapage : `white-headers-dark-text`, `process-all-pages-theme`, `planning-compta-visual-alignment`, `planning-stat-drilldown`, `sidebar-scroll`, `budget-compact-view` (une assertion). Leurs vérifications de JSX et de comportement sont conservées.
- Compilation : compilation complète des deux applications (JSX + CSS) avec esbuild, sans erreur ni avertissement. **La compilation Vite n'a pas pu être lancée** : `vite` et les dépendances npm ne sont pas installés dans l'environnement, et l'accès réseau est fermé. À relancer chez vous : `npm install` puis `npm run build:process` et `npm run build:compta`.
- Contrôle visuel dans Chrome (sans interface), avec un client Supabase simulé et 14 dossiers fictifs utilisés **uniquement pour les captures**, rien dans le projet. Plus de 30 écrans et interactions ont été vérifiés en 1 440 px, 1 024 px et 390 px. Contrôle qualité et Cycle de vie sont identiques au pixel près à leur rendu dans Compta.

## 5. Points laissés en l'état (à arbitrer)

- **Couleur de Process dans le sélecteur d'applications** (`packages/ui/src/novacab-shell.js`, violet `#7c5cd6`) : elle sert à distinguer les 7 logiciels dans le sélecteur et l'icône d'onglet. La passer au bleu de Compta rendrait les deux applications indiscernables à cet endroit.
- **Documents exportés** (PDF, Excel, impressions) : leurs gabarits gardent leurs couleurs. Ce sont des documents, pas l'interface.
- **Couleurs d'identité des factures** (module Facturation, masqué) : ce sont des valeurs par défaut enregistrées en base, non modifiées.
- `FinanceCockpit.jsx` n'est importé nulle part. Ce code mort n'a pas été modifié.
- Défauts hérités de Compta, donc reproduits à l'identique : léger débordement horizontal (de 10 à 30 px) sur certains écrans en 390 px, et arrêt gris chaud dans le dégradé de l'en-tête « Comparatif des budgets clients ». Pour les corriger dans les deux applications à la fois, il suffit de modifier `packages/ui/src/novacab-app/`.
