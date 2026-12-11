# NOVACAB 360 — Suivi Avis, phase 5 (v0.8.33)

## Périmètre livré

- Actions de traitement persistantes attachées au couple dossier NOVACAB/SIREN, et non à un import isolé. Elles survivent donc aux imports suivants.
- Statuts : `a_traiter`, `en_cours`, `en_attente`, `terminee`.
- Priorité de 1 à 10, échéance facultative, affectation facultative.
- Alertes visuelles si priorité >= 7 ou échéance dépassée sur une action non terminée.
- Commentaires horodatés, ajout uniquement (pas de modification/suppression depuis l'interface).
- Conservation de trois onglets : Vue d'ensemble, Dossiers, Imports.

## Sécurité proposée

- Deux nouvelles tables : `novacab_tax_notice_work_items` et `novacab_tax_notice_work_comments`.
- RLS activée ; lecture conditionnée au portefeuille actif et au helper `pilotage_can_access_client_data` sur le client associé.
- Aucune écriture directe accordée aux rôles `anon` ou `authenticated`.
- Les écritures passent par deux RPC `SECURITY DEFINER` avec `search_path` fixé :
  - `pilotage_upsert_tax_notice_work_item`
  - `pilotage_add_tax_notice_work_comment`
- Le dossier doit exister dans un import du portefeuille, être rapproché avec un client unique et être accessible à l'utilisateur.
- L'affectation est limitée aux profils pour lesquels `current_user_full_dossier_scope()` est vrai et à un membre `team` actif du même portefeuille (`auth_user_id`).
- Les commentaires sont ajoutés sans droit d'édition ou suppression directe.
- Aucun contenu fiscal détaillé n'est ajouté à Realtime.

## Migration

Fichier : `supabase/migrations/20261211160000_novacab_suivi_avis_workflow.sql`.

**État : appliquée directement au projet Supabase `ybewryneaksqhtlagvxk` le 11/12/2026.** Les tests multi-profils restent nécessaires avant mise en production.

## Recette obligatoire avant production

1. Vérifier les types réels de `clients.id`, `team.auth_user_id`, `team.portefeuille_id` et `team.statut` dans le projet cible.
2. Appliquer la migration en environnement de recette uniquement.
3. Avec un administrateur/CDM du portefeuille : créer une action, affecter à un collaborateur actif, modifier le statut, ajouter un commentaire.
4. Avec le collaborateur affecté : vérifier lecture, changement de statut et ajout de commentaire.
5. Vérifier qu'un collaborateur non habilité ne peut pas affecter à un tiers.
6. Vérifier qu'un utilisateur d'un autre portefeuille ne peut lire ni écrire les actions/commentaires.
7. Vérifier qu'un utilisateur sans accès au dossier ne peut pas lire ni écrire les éléments associés.
8. Importer un nouvel instantané pour le même SIREN et vérifier que les actions/commentaires restent visibles.
9. Vérifier qu'un SIREN non rapproché ou ambigu ne permet pas de créer une action de suivi.
10. Vérifier que les tables détaillées ne sont pas publiées dans Realtime.

## Tests locaux effectués

- 22 tests ciblés réussis (phase 5, persistance, package métier).
- `node --check` du package métier réussi.
- Transpilation syntaxique JSX TypeScript : 0 diagnostic.
- Build Vite complet et exécution PostgreSQL de la migration non réalisés dans cet environnement.

## Correctif 0.8.34 — notifications d'affectation

- La notification est persistée dans `process_admin_notifications` par un trigger SQL lors d'une nouvelle affectation ou réaffectation.
- Le canal Realtime écoute les notifications destinées à l'utilisateur connecté et les changements de la file d'actions.
- Seule la table opérationnelle des actions est ajoutée à `supabase_realtime`. Les avis fiscaux, enregistrements détaillés et commentaires ne sont pas publiés.
- Migration complémentaire : `20261211170000_novacab_suivi_avis_assignment_notifications.sql`.
- Cette migration complémentaire est préparée dans le dépôt, mais n'a pas été appliquée à Supabase. Elle doit être appliquée avant de valider les notifications en environnement de recette.
