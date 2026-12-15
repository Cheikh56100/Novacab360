# Moteur de procédures — Phase 1

Cette migration est **additive**. Elle crée cinq tables `pilotage_procedure_*` dédiées à Pilotage. Elle ne modifie ni `clients`, ni `team`, ni `portefeuilles`, ni les tables historiques des passerelles métier.

## Modèle

- `pilotage_procedure_templates` : catalogue de parcours réutilisables par portefeuille.
- `pilotage_procedure_template_steps` : étapes par défaut d'un modèle.
- `pilotage_procedures` : procédure ouverte pour un client, avec responsable, priorité et échéance.
- `pilotage_procedure_steps` : copie indépendante des étapes du modèle, modifiable dossier par dossier.
- `pilotage_procedure_events` : journal append-only des actions.

Les références `client_id` restent des identifiants texte afin de ne pas imposer de contrainte FK sur le schéma partagé Novacab. `client_name` conserve un instantané lisible du nom du client.

## Sécurité

RLS activée sur les cinq tables. La lecture et les écritures sont bornées au portefeuille de l'utilisateur via `public.team` et `auth.uid()`. Le navigateur ne fait jamais autorité sur le rôle. Les événements sont en lecture/insertion uniquement.

## Déploiement prudent

1. Vérifier que la migration n'a pas déjà été appliquée.
2. Faire un backup Supabase avant toute migration.
3. Exécuter uniquement `supabase/migrations/20261210_pilotage_procedure_engine.sql` dans un environnement de test.
4. Vérifier les politiques RLS avec deux comptes de portefeuilles différents et un super administrateur.
5. Ne pas appliquer les anciennes migrations non exécutées en bloc : leur ordre et leur état réel doivent être rapprochés du journal Supabase.

Aucun modèle métier n'est préchargé automatiquement et aucune donnée historique n'est convertie à cette étape.
