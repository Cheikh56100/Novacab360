# Audit des 58 divergences Process / Compta — v0.8.9

Le relevé SHA-256 du monorepo identifie **58 chemins divergents** sur 165 chemins communs. Une divergence de fichier ne signifie pas automatiquement une anomalie : elle peut matérialiser une capacité, un rôle ou une configuration propre à l’application.

## Synthèse par domaine

- **Configuration, documentation et packaging : 13 fichiers.** Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo.
- **Tests et contrats métier : 10 fichiers.** Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE.
- **Administration / EBICS / exports : 8 fichiers.** Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow.
- **Référentiel client : 5 fichiers.** Garder les pages et styles comme façades UI ; déplacer uniquement les règles pures et les appels communs vers `@novacab/clients`.
- **Interface et présentation : 4 fichiers.** Ne pas fusionner les feuilles de style ou les points d’entrée tant que le portail unifié n’est pas livré ; définir progressivement des tokens et composants communs.
- **AGE / AGO : 3 fichiers.** Préserver les règles de production et de génération de documents propres à chaque espace ; mutualiser les fonctions pures après tests de non-régression.
- **Bilans et production : 3 fichiers.** Conserver dans Compta les écrans métier ; mutualiser les fonctions pures uniquement si les règles de clôture et de suivi sont strictement identiques.
- **Cycle de vie des dossiers : 3 fichiers.** Préserver les différences de workflow ; toute mutualisation doit respecter les transitions, la passation et la validation à quatre yeux.
- **Procédures et rapports : 3 fichiers.** Garder les workflows UI séparés ; mutualiser les contrats de données et les générateurs indépendants de l’application.
- **Pilotage stratégique et budgets : 3 fichiers.** Comparer calculs, prorata, périodes et historique avant extraction ; ne pas fusionner des écrans sur la seule base de leur nom.
- **Synchronisation et adaptateurs client : 2 fichiers.** Priorité haute : centraliser les règles d’accès et de mapping, mais conserver des adaptateurs explicites pour les champs et événements spécifiques.
- **Tâches transverses : 1 fichiers.** Le repository partagé est déjà factory-based ; le seul écart constaté est le paramètre de source (`process` / `compta`), à conserver.

## Décisions déjà prises dans cet audit

- `src/novacabBridge.js` : Process applique désormais le filtre commun portefeuille/rôle dès le chargement, comme Compta. Le mode « Direction / Mes dossiers » reste géré par l’interface Process.
- `src/administration/administrationApi.js` et `adminHub.js` : le workflow de signatures EBICS de Process est une différence fonctionnelle ; ne pas le supprimer pour obtenir une égalité artificielle.
- `src/sharedTasksRepository.js` : la factory CORE est commune ; seul le paramètre `source` distingue Process et Compta, ce qui doit rester explicite pour l’audit des événements.
- `src/novacabMapping.js` : les adaptateurs conservent les champs historiques propres à Process et Compta ; le mapping canonique reste dans `@novacab/clients`.

## Inventaire détaillé

| Chemin | Domaine | Décision recommandée |
|---|---|---|
| `.env.example` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `.gitignore` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `CHANGELOG-0.6.109-ANNUAIRE-CASE-UNIQUE.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `CHANGELOG-0.6.119.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `CHANGELOG-COMPLETUDE-COHERENCE.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `DEPLOIEMENT-NETLIFY.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `LIRE-AVANT-DEPLOIEMENT-SUPABASE.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `PREMISE-EN-PRODUCTION-CHECKLIST.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `README.md` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `index.html` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `package-lock.json` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `package.json` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `src/administration/AdministrationHubPage.jsx` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/adminHub.js` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/adminReports.js` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/administration.css` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/administrationApi.js` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/ebicsExcelExport.js` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/engagementExcelExport.js` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/administration/feExcelExport.js` | Administration / EBICS / exports | Comparer les capacités une par une ; garder les signatures EBICS propres à Process tant que Compta n’a pas le même workflow. |
| `src/ageAgo/AgeAgoPage.jsx` | AGE / AGO | Préserver les règles de production et de génération de documents propres à chaque espace ; mutualiser les fonctions pures après tests de non-régression. |
| `src/ageAgo/ageAgoExports.js` | AGE / AGO | Préserver les règles de production et de génération de documents propres à chaque espace ; mutualiser les fonctions pures après tests de non-régression. |
| `src/ageAgo/rules.js` | AGE / AGO | Préserver les règles de production et de génération de documents propres à chaque espace ; mutualiser les fonctions pures après tests de non-régression. |
| `src/bilans/SuiviBilansPage.jsx` | Bilans et production | Conserver dans Compta les écrans métier ; mutualiser les fonctions pures uniquement si les règles de clôture et de suivi sont strictement identiques. |
| `src/bilans/bilanExports.js` | Bilans et production | Conserver dans Compta les écrans métier ; mutualiser les fonctions pures uniquement si les règles de clôture et de suivi sont strictement identiques. |
| `src/bilans/bilansApi.js` | Bilans et production | Conserver dans Compta les écrans métier ; mutualiser les fonctions pures uniquement si les règles de clôture et de suivi sont strictement identiques. |
| `src/clients/ClientCreationPage.jsx` | Référentiel client | Garder les pages et styles comme façades UI ; déplacer uniquement les règles pures et les appels communs vers `@novacab/clients`. |
| `src/clients/ClientProfilePage.jsx` | Référentiel client | Garder les pages et styles comme façades UI ; déplacer uniquement les règles pures et les appels communs vers `@novacab/clients`. |
| `src/clients/client-creation.css` | Référentiel client | Garder les pages et styles comme façades UI ; déplacer uniquement les règles pures et les appels communs vers `@novacab/clients`. |
| `src/clients/client-profile.css` | Référentiel client | Garder les pages et styles comme façades UI ; déplacer uniquement les règles pures et les appels communs vers `@novacab/clients`. |
| `src/clients/clientCreationApi.js` | Référentiel client | Garder les pages et styles comme façades UI ; déplacer uniquement les règles pures et les appels communs vers `@novacab/clients`. |
| `src/closure/FinMissionPage.jsx` | Cycle de vie des dossiers | Préserver les différences de workflow ; toute mutualisation doit respecter les transitions, la passation et la validation à quatre yeux. |
| `src/engagement/engagementLetters.js` | Interface et présentation | Ne pas fusionner les feuilles de style ou les points d’entrée tant que le portail unifié n’est pas livré ; définir progressivement des tokens et composants communs. |
| `src/layout-uniform.css` | Interface et présentation | Ne pas fusionner les feuilles de style ou les points d’entrée tant que le portail unifié n’est pas livré ; définir progressivement des tokens et composants communs. |
| `src/main.jsx` | Interface et présentation | Ne pas fusionner les feuilles de style ou les points d’entrée tant que le portail unifié n’est pas livré ; définir progressivement des tokens et composants communs. |
| `src/novacabBridge.js` | Synchronisation et adaptateurs client | Priorité haute : centraliser les règles d’accès et de mapping, mais conserver des adaptateurs explicites pour les champs et événements spécifiques. |
| `src/novacabMapping.js` | Synchronisation et adaptateurs client | Priorité haute : centraliser les règles d’accès et de mapping, mais conserver des adaptateurs explicites pour les champs et événements spécifiques. |
| `src/procedures/ProceduresPage.jsx` | Procédures et rapports | Garder les workflows UI séparés ; mutualiser les contrats de données et les générateurs indépendants de l’application. |
| `src/procedures/comprehensiveReport.js` | Procédures et rapports | Garder les workflows UI séparés ; mutualiser les contrats de données et les générateurs indépendants de l’application. |
| `src/procedures/procedures.css` | Procédures et rapports | Garder les workflows UI séparés ; mutualiser les contrats de données et les générateurs indépendants de l’application. |
| `src/sharedTasksRepository.js` | Tâches transverses | Le repository partagé est déjà factory-based ; le seul écart constaté est le paramètre de source (`process` / `compta`), à conserver. |
| `src/strategic/StrategicDashboard.jsx` | Pilotage stratégique et budgets | Comparer calculs, prorata, périodes et historique avant extraction ; ne pas fusionner des écrans sur la seule base de leur nom. |
| `src/strategic/budgetStatistics.test.js` | Pilotage stratégique et budgets | Comparer calculs, prorata, périodes et historique avant extraction ; ne pas fusionner des écrans sur la seule base de leur nom. |
| `src/strategic/indicators.css` | Pilotage stratégique et budgets | Comparer calculs, prorata, périodes et historique avant extraction ; ne pas fusionner des écrans sur la seule base de leur nom. |
| `src/styles.css` | Interface et présentation | Ne pas fusionner les feuilles de style ou les points d’entrée tant que le portail unifié n’est pas livré ; définir progressivement des tokens et composants communs. |
| `src/takeover/TakeoverPage.jsx` | Cycle de vie des dossiers | Préserver les différences de workflow ; toute mutualisation doit respecter les transitions, la passation et la validation à quatre yeux. |
| `src/transitions/TransitionPage.jsx` | Cycle de vie des dossiers | Préserver les différences de workflow ; toute mutualisation doit respecter les transitions, la passation et la validation à quatre yeux. |
| `supabase/config.toml` | Configuration, documentation et packaging | Conserver les valeurs et instructions propres à chaque application ; extraire uniquement les paramètres réellement communs dans la racine du monorepo. |
| `tests/administrative-tools-permissions.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/annual-billing-monthly-totals.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/client-activity-completeness.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/client-company-identity.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/client-portfolio-export.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/client-tax-and-health-profile.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/dossier-transitions.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/novacab-sync-contract.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/prospect-opening-no-four-eyes-and-bilan-mode.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |
| `tests/prospect-vat-settings.test.js` | Tests et contrats métier | Ne pas chercher à rendre les tests identiques : conserver les tests de comportement propres à chaque application et ajouter des tests de contrat communs dans CORE. |

## Priorités de la suite

1. Auditer les opérations de synchronisation client et les différences de contrats d’écriture.
2. Auditer les services d’administration et les périmètres EBICS sans retirer les fonctions propres à Process.
3. Comparer les règles de transitions, reprise et fin de mission, en particulier les contrôles de validation et d’historique.
4. Vérifier les calculs budgétaires et annuels sur des cas de référence avant toute extraction supplémentaire.
5. Garder les points d’entrée, styles et configurations séparés jusqu’à l’intégration réelle dans le portail NOVACAB 360.

## Limites

Cet audit compare les sources présentes dans l’archive ; il ne constitue pas un test fonctionnel sur les données de production. Aucun déploiement applicatif ni migration Supabase n’a été effectué dans cette version.
