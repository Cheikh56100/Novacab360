# Migrations de référence — Passerelles métiers

Les migrations sources de Novacab Process nécessaires aux sept passerelles sont conservées dans `supabase/process-migrations-reference/`. Ce dossier est volontairement hors de `supabase/migrations/` : il ne sera pas exécuté automatiquement par `supabase db push`.

## Dépendances fonctionnelles repérées

| Passerelle | Tables / fonctions principales |
|---|---|
| Outils administratifs (dont EBICS) | `pilotage_ebics_coverage`, `pilotage_procedures`, `pilotage_procedure_steps`, `pilotage_procedure_events`, `pilotage_procedure_comments`, `pilotage_procedure_attachments`, `pilotage_procedure_templates`, `pilotage_engagement_letters`, `pilotage_fe_followup` et RPC d'import/suppression EBICS |
| Suivi documents clients | `documentary_checklist_items`, `documentary_checklist_history`, `pilotage_client_profiles`, bucket Storage `documentary-checklists` |
| Création de clients | `ldm_prospects`, `ldm_settings`, RPC `pilotage_create_client_from_prospect`, `pilotage_request_client_opening`, `pilotage_reject_client_opening`, listes de portefeuilles et d'équipe |
| Suivi des dépôts de bilans | `pilotage_depots_bilans`, `pilotage_depots_bilans_exercices`, `process_client_budgets` |
| Reprises de dossiers | `pilotage_dossier_reprises`, `pilotage_dossier_reprise_events` |
| Fin de mission | `pilotage_fins_mission`, `pilotage_fin_mission_events` |
| AGE / AGO | `pilotage_ago_records`, RPC `pilotage_list_portfolio_collaborators_v2` |

## Règle d'application

Novacab Process est déjà raccordé au même Supabase cible. Il est donc probable que tout ou partie de ces objets existent déjà. **Ne pas lancer les fichiers de ce dossier en bloc.**

Avant toute application :

1. faire une sauvegarde Supabase ;
2. lire l'historique des migrations réellement appliquées ;
3. vérifier l'existence et la définition de chaque table, index, fonction RPC, bucket et policy RLS ;
4. comparer les définitions avec les fichiers de référence ;
5. appliquer uniquement les objets manquants, dans l'ordre chronologique et de dépendance, en préproduction d'abord.

Les fichiers portant des dates ultérieures au 23 novembre 2026 proviennent de l'archive Process fournie. Leur présence ici signifie « dépendance source à vérifier », et non « migration déjà appliquée » ni « autorisation de l'appliquer ».
