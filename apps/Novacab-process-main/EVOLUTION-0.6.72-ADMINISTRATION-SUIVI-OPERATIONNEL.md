# Évolution 0.6.72 — Administration & Direction : suivi opérationnel

## Règles retenues
- Chaque nouvelle demande Process reçoit une checklist d'actions opérationnelles (y compris les demandes qui ne sont pas des sorties clients).
- Chaque action non terminée doit être affectée à un responsable et comporter une échéance avant l'enregistrement du traitement.
- L'administration ne clôture pas directement : elle propose la clôture, qui passe au statut « À valider par le collaborateur ».
- Le demandeur peut confirmer et clôturer, ou demander un complément avec un commentaire. Dans ce dernier cas, la demande revient « En cours ».
- Les changements d'état et d'actions sont journalisés dans `process_admin_activity`.
- Une fonction de relance quotidienne signale les demandes échues au demandeur et à l'équipe Administration & Direction. Le déclenchement automatique est installé si l'extension `pg_cron` est disponible ; sinon, programmer la fonction dans Supabase Cron.

## Déploiement Supabase
Appliquer dans l'ordre les migrations déjà présentes puis `supabase/migrations/20261116_administration_operational_followup.sql`.

## Limite de compatibilité
Les demandes natives de l'ancienne table `administration_requests` restent fusionnées et consultables. Le nouveau circuit de validation à double confirmation et le journal opérationnel s'appliquent aux demandes `process_admin_requests` créées et gérées par Novacab Process. Une migration distincte de la table historique sera nécessaire pour lui appliquer exactement le même cycle sans écraser ses métadonnées existantes.
