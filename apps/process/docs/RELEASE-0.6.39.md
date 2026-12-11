# Novacab Process 0.6.39 — renforcement de l'espace confidentiel LCB-FT

## Correctifs livrés
- Politique SELECT de l'historique désormais corrélée à une fiche visible et à son dossier/portefeuille.
- Politique UPDATE de la fiche : contrôle du rattachement dossier/client/portefeuille dans `USING` et `WITH CHECK`.
- Fonction d'historisation `SECURITY DEFINER` avec `search_path = pg_catalog` et références de schéma qualifiées.
- Snapshots futurs limités à une liste blanche de métadonnées ; notes restreintes et références de coffre exclues.
- Nettoyage rétroactif de ces deux champs dans les snapshots déjà présents.
- Fonctions de trigger non exécutables directement par les rôles API.
- RPC de journalisation des consultations durcie ; l'interface journalise l'ouverture de l'espace et l'ouverture de l'historique avant de charger ces données.

## Migration
Appliquer après les migrations confidentielles et de journalisation déjà présentes :
`supabase/migrations/20261209_pilotage_lcbft_confidential_security_hardening.sql`.

La migration met à jour des politiques et fonctions, retire deux champs des anciens snapshots et ajuste les privilèges d'exécution. La tester d'abord sur une base de recette et sauvegarder la base avant application.

## Limites non levées
- La journalisation ajoutée à l'interface couvre les ouvertures via l'application, mais **ne journalise pas toutes les lectures SQL/REST directes**. Elle n'est donc pas un audit exhaustif ni une preuve de toutes les consultations. Pour cela, il faut une journalisation au niveau passerelle/API ou une solution d'audit serveur compatible avec le projet Supabase.
- Le chiffrement applicatif dédié des champs n'est pas implémenté. Le document complet reste dans un coffre-fort externe validé.
- Aucun accès distant à Supabase n'a été utilisé ; la migration n'est pas appliquée automatiquement.
- Le build doit être exécuté dans un environnement disposant des dépendances npm.

## Recette après migration
1. Rejouer les diagnostics RLS, policies, privilèges et fonctions.
2. Vérifier qu'un utilisateur habilité ne lit l'historique que des fiches autorisées.
3. Vérifier que les appels directs aux fonctions de trigger sont refusés.
4. Créer puis modifier une fiche fictive ; vérifier que les snapshots ne contiennent ni `restricted_note` ni `secure_vault_reference`.
5. Vérifier qu'une ouverture de l'espace et une consultation de l'historique ajoutent une ligne au journal d'accès.
6. Vérifier avec les comptes collaborateur et autre portefeuille que les lectures et écritures restent refusées.

Diagnostic post-migration en lecture seule : `supabase/diagnostics/20261209_lcbft_confidential_security_postcheck.sql`.
