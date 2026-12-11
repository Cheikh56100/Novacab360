# LCB-FT — Phase 1 : dossier client et synthèse

## Contenu livré
- Entrée LCB-FT dans la navigation existante.
- Liste des clients visibles par l'utilisateur connecté.
- Ouverture d'un dossier LCB-FT par client.
- Synthèse du statut, du niveau de risque et du niveau de vigilance.
- Observations générales enregistrables.
- Journal d'événements généré par trigger SQL.
- Aucune suppression physique de dossier depuis l'interface.

## Déploiement requis
1. Sauvegarder le projet Supabase.
2. Vérifier que les migrations LDM précédentes ont été appliquées, car la migration utilise `public.pilotage_my_portefeuille()`.
3. Examiner puis exécuter `supabase/migrations/20261111_pilotage_lcbft_core.sql` dans le SQL Editor Supabase.
4. Déployer le frontend.
5. Tester avec deux utilisateurs de portefeuilles différents : chacun ne doit voir que ses propres dossiers.
6. Tester la création et l'enregistrement d'observations avec un compte de test.

## Limites connues de cette phase
- Pas encore de questionnaire, de cotation, de diligences, ni de registre d'opérations sensibles.
- Les niveaux de risque et de vigilance restent « non évalué / à déterminer » ; aucun calcul automatique n'est exécuté.
- Le journal de cette première phase suit les créations et modifications du dossier et ses observations. Les événements métier détaillés seront ajoutés dans les phases suivantes.
- Les permissions et fonctions de la base doivent être testées dans le projet Supabase cible avant toute utilisation réelle.

## Tests
Les 23 tests automatisés existants passent (`npm test`).
La compilation Vite n'a pas pu être exécutée dans l'environnement de préparation : le binaire Vite présent dans l'archive n'est pas exécutable et le paquet Vite n'est pas disponible à son chemin attendu. Effectuer `npm ci` puis `npm run build` dans l'environnement de développement avant déploiement.

## Correctif (phase 2)
La migration `20261112_pilotage_lcbft_core_fix_audit.sql` corrige l'écriture de l'événement `CASE_CREATED` (trigger `BEFORE INSERT` incompatible avec la clé étrangère) : sans elle, l'ouverture d'un dossier échouait. Voir `LCBFT-PHASE-2.md`.
Le build Vite et `npm ci` ont depuis été exécutés avec succès.
