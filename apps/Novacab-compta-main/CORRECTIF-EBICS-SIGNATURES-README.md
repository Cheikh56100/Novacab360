# Correctif EBICS – Novacab Compta 0.6.127

## Fichiers
- `procedures/ProceduresPage.jsx` et `src/procedures/ProceduresPage.jsx` : cases séparées client/expert, persistance dans `pilotage_procedure_steps`, journal d’événements, compteurs, cases dans le registre principal, contrôle avant validation de banque.
- `procedures/procedures.css` et `src/procedures/procedures.css` : styles des compteurs et cases.
- `tests/ebics-signatures-ui.test.js` : tests de non-régression des trois exigences.
- `supabase/process-migrations-reference/20270203_pilotage_ebics_separate_signatures.sql` : migration partagée de normalisation des anciennes étapes et des modèles EBICS.

## Application
Décompresser cette archive à la racine du dépôt Novacab Compta en conservant l’arborescence et en remplaçant les fichiers existants. Ne remplacez pas `package.json` ni `package-lock.json` : la mise à niveau Vite 6.4.5 / esbuild 0.25.0 doit être conservée.

## Vérifications locales
Dans le dépôt Compta :
```cmd
npm test
npm run build
npm audit
```

Attendu : les trois tests EBICS passent, le build réussit et `npm audit` reste sans vulnérabilité.

## Supabase
La migration est fournie dans `process-migrations-reference` uniquement. Elle touche les tables partagées `pilotage_procedure_template_steps` et `pilotage_procedure_steps`. Ne l’exécutez pas depuis Compta et ne la déployez pas automatiquement. Vérifiez d’abord si la migration `20270203_pilotage_ebics_separate_signatures.sql` est déjà appliquée dans le projet Supabase partagé. Si elle ne l’est pas, elle doit être ajoutée/exécutée une seule fois via le dépôt Process canonique, après revue de l’état des étapes existantes.
