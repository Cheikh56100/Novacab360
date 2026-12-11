# Novacab Process 0.6.68 — Suppression définitive contrôlée des dossiers

## Nouveautés
- Ajout d'un bouton « Supprimer définitivement le dossier » dans la fiche Client Novacab.
- Double confirmation : avertissement irréversible puis saisie exacte du nom du dossier.
- Appel RPC Supabase `pilotage_delete_client_permanently` sous session authentifiée.
- Autorisation réservée aux rôles expert, associé, admin et super_admin, dans le portefeuille autorisé (super-administrateur global selon `public.is_super_admin()`).
- Vérification dynamique de toutes les tables publiques comportant une colonne `client_id`, y compris celles sans clé étrangère. La suppression est bloquée dès qu'une dépendance contient une ligne.
- Journal indépendant `pilotage_client_deletion_audit` sans clé étrangère vers le dossier supprimé.
- Le prospect d'origine est conservé et marqué `opening_status = 'deleted'` ; son lien de conversion est remis à NULL.

## Installation
1. Exécuter `supabase/migrations/20261113_pilotage_client_permanent_delete.sql` dans Supabase.
2. Déployer l'application 0.6.68.
3. Ouvrir Clients Novacab, sélectionner le dossier de test, puis utiliser « Supprimer définitivement le dossier ».

La migration ne supprime aucun dossier lors de son installation. Aucun dossier n'est supprimé automatiquement. Les suppressions sont bloquées si des données rattachées sont détectées.
