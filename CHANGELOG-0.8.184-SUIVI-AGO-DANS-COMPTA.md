# NOVACAB 360 — 0.8.184

## Suivi AGO déplacé dans NOVACAB Compta > Juridique
- Compta : l'espace **Juridique** a un nouvel onglet **Suivi AGO** (entre « Vue d'ensemble » et « Demandes juridiques ») qui monte `src/ageAgo/AgeAgoPage.jsx` (module déjà présent dans Compta) avec le référentiel partagé. Un raccourci est ajouté dans la vue d'ensemble.
- Compta : les anciens identifiants de route `process-age-ago`, `age-ago` et `suivi-ago` ouvrent Juridique.
- Process : l'ancienne entrée « AGE / AGO » redirige vers `/compta/#/legal` au lieu de `/suivi-ago/`.

## Retrait complet de Suivi AGO de NOVACAB 360
- Suppression de l'application `apps/Novacab-suivi-ago-main` (workspace, scripts `dev:/build:/test:suivi-ago`, `package.json`, `package-lock.json`).
- Build unifié (`build-unified.mjs`) et lanceur local (`dev-local-unified.mjs`) : plus de `/suivi-ago/`, plus de port 5176, plus de règle `_redirects`.
- Portail : carte « NOVACAB Suivi AGO », habilitation `suivi-ago`, module `annualFilings`, proxy Vite `/suivi-ago` et lien de la page de connexion retirés.
- `packages/ui` : entrée `suivi-ago` du sélecteur d'applications, sélecteurs d'en-tête `.ago-top` / `.ago-top-right` et bloc CSS `.ago-app` retirés.
- Tests mis à jour (portail, UI, Compta) ; un test vérifie que l'onglet Suivi AGO est bien dans Juridique.

## Base de données — migration à appliquer (non exécutée ici)
`supabase/migrations/20270210120000_novacab_suivi_ago_integre_compta_juridique.sql`
- Les politiques RLS de `pilotage_ago_records` (select / insert / update) exigent désormais l'habilitation **`novacab-compta`** au lieu de `suivi-ago`. **À appliquer avant le déploiement**, sinon l'onglet Suivi AGO de Compta ne chargera plus les lignes pour les non-super-admins une fois `suivi-ago` désactivé.
- Le logiciel `suivi-ago` passe en `retired` / inactif et ses habilitations cabinet et individuelles sont désactivées (aucune suppression). Les données AGO sont conservées.

## Conservé volontairement
- `extensions/suivi-ago/` (extension Chrome Infogreffe / DATA INPI) et l'import JSON / CSV de `packages/annual-filings` : outils distincts de l'application retirée.
- Le composant `AgeAgoPage` de Process (code non monté, déjà redirigé) ; il peut être supprimé dans une étape de nettoyage séparée.
- Les migrations historiques 20261216… (non modifiées).

## Validation
- `node --test` : portail 50/50 ; Compta 149/155 ; UI 45/47. Les 8 échecs (6 Compta, 2 Temps) existent à l'identique dans l'archive 0.8.183 d'origine.
- Syntaxe JSX/JS des fichiers modifiés vérifiée avec esbuild. Build Vite complet et rendu visuel non vérifiés (dépendances non installées).
