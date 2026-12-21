# Migrations NOVACAB Entrée en mission — 19/12/2026

Le projet Supabase principal `ybewryneaksqhtlagvxk` contient les migrations suivantes, appliquées et vérifiées directement sur le projet :

- `20261219140648` — garde d'intégrité portefeuille/client des missions ;
- `20261219140751` — validation des contraintes des évaluations de risque LCB-FT ;
- `20261219141410` — garde du statut initial des dossiers LCB-FT ;
- `20261219143928` — prise en charge du sujet prospect par les dossiers LCB-FT, cycles et questionnaires ;
- `20261219144431` — bucket privé et métadonnées des documents prospects ;
- `20261219144510` — prise en charge du sujet prospect par connaissance, vigilance, diligences, snapshots, opérations sensibles et déclarations confidentielles ;
- `20261219144542` — RPC prospect de vigilance et déclaration confidentielle, audit de conversion et rattachement des données ;
- `20261219144556` — restrictions d'exécution des RPC SECURITY DEFINER ;
- `20261219144635` — correctif de l'audit des déclarations confidentielles lors de la conversion ;
- `20261219144717` — règles de rattachement des justificatifs aux diligences et opérations sensibles ;
- `20261219144729` — contrôle de cohérence justificatif/statut de diligence ;
- `20261219145044` — cycle de dépôt pending/uploaded des documents prospects ;
- `20261219145229` — catalogue du logiciel NOVACAB Entrée en mission ;
- `20261219145433` — droits authentifiés et lecture des documents en attente par leur déposant ;
- `20261219145537` — garde de lecture entre sujet et dossier parent LCB-FT ;
- `20261219145602` — droits d'insertion et de mise à jour des prospects.

Le fichier `supabase/migrations/20261219160000_novacab_entree_mission_app_registration.sql` maintient dans le dépôt le catalogue, les droits documentaires et les gardes de lecture ajoutés pour le raccordement de l'application.

Les migrations antérieures listées ci-dessus restent enregistrées dans `supabase_migrations.schema_migrations` sur le projet Supabase. Ne pas les rejouer manuellement : elles ont déjà été appliquées.
