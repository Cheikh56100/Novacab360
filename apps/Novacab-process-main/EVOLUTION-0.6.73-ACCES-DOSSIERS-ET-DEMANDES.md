# Évolution 0.6.73 — Cloisonnement des dossiers et demandes

## Règles de visibilité

- **Administrateur / super administrateur** : tous les dossiers du portefeuille et toutes les demandes.
- **Expert** : tous les dossiers du portefeuille et toutes les demandes.
- **Directeur de mission** (`directeur_mission` ou `directeur de mission`) : tous les dossiers du portefeuille et toutes les demandes.
- **Autres profils, dont collaborateur et chef de mission** : uniquement les dossiers pour lesquels leur fiche équipe est affectée (collaborateur principal, expert, directeur de mission, chef de mission ou assistant). Ils ne voient que les demandes qu'ils ont eux-mêmes créées.

## Demandes collaborateurs

- Le choix du dossier est obligatoire.
- La liste de choix est limitée aux dossiers accessibles par le compte.
- Une création sans dossier ou sur un dossier non affecté est refusée côté base Supabase, même en contournant l'interface.
- Les profils à visibilité complète conservent la possibilité de créer une demande transversale sans dossier précis.

## Sécurité

- Filtrage complémentaire dans le chargement du référentiel côté application.
- Politiques RLS restrictives sur `public.clients` pour empêcher la lecture hors affectation.
- Vérification RLS à l'insertion des demandes `process_admin_requests`.
- Cloisonnement des demandes historiques `administration_requests` lorsque la table et les colonnes attendues existent.
- Les fonctions de contrôle des rôles sont `SECURITY DEFINER` et limitées aux utilisateurs authentifiés.

## Déploiement

Appliquer `supabase/migrations/20261116_role_based_dossier_access.sql` dans le projet Supabase avant de déployer le front 0.6.73. Tester avec un compte collaborateur affecté à deux dossiers, un collaborateur sans affectation, un expert, un administrateur et un directeur de mission.

## Limite à contrôler

Le cloisonnement s’étend aux tables métiers portant directement `client_id` et `portefeuille_id`, aux principales tables enfants des procédures, LCB-FT et missions, ainsi qu’aux deux espaces de stockage de documents. Les modules purement transversaux sans `client_id` (modèles, paramètres de portefeuille, etc.) restent gérés par leurs politiques propres et doivent être réservés aux rôles appropriés.
