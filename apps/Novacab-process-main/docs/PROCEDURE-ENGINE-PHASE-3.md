# Moteur de procédures — Phase 3 : catalogue éditable

## Fonctionnalités livrées

- Accès au catalogue depuis « Procédures clients ».
- Création et modification de modèles : nom, code, catégorie, description et activation.
- Gestion des étapes : intitulé, description, ordre, caractère obligatoire, poids et délai cible en jours.
- Désactivation/réactivation d'un modèle sans suppression de son historique ni de ses procédures déjà créées.
- Les procédures déjà créées conservent leur copie des étapes. La suppression d'une étape du modèle ne supprime pas les étapes déjà copiées ; seule la référence au modèle est détachée (`ON DELETE SET NULL`).
- Cloisonnement par portefeuille conservé via RLS et table `team`.

## Migration supplémentaire

Après vérification du journal de migrations et sauvegarde, appliquer dans cet ordre si les précédentes ne sont pas déjà appliquées :

1. `20261210_pilotage_procedure_engine.sql`
2. `20261211_pilotage_procedure_templates_seed.sql`
3. `20261212_pilotage_procedure_template_step_delete.sql`

La migration de phase 3 ajoute uniquement le droit de supprimer une étape de modèle dans le portefeuille autorisé. Elle n'accorde pas la suppression des modèles ou des procédures. Les événements restent append-only.

## Vérifications

- Tests Node : `npm test`.
- Build Vite : `npm run build` (à exécuter dans un environnement où les dépendances npm sont installées).
- Aucun SQL n'a été appliqué à Supabase depuis ce travail. Aucun test RLS en base réelle n'a été exécuté.
