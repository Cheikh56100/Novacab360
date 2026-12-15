# Synchronisation Registre client / Suivi bilans — Process et Compta

1. Sauvegarder la base Supabase.
2. Examiner `supabase/process-migrations-reference/20261203_process_sync_clients_suivi_bilans.sql`.
3. Appliquer cette migration **une seule fois** sur le projet Supabase partagé par Novacab Process et Novacab Compta. Si elle a déjà été appliquée lors du déploiement Process 0.6.333, ne pas la rejouer manuellement.
4. Déployer Novacab Compta 0.6.148.
5. Ouvrir le Suivi bilans et vérifier que les nouveaux dossiers actifs du portefeuille apparaissent, notamment SCI SASIL si elle est bien dans ce portefeuille.
6. Contrôler qu'un utilisateur ne voit que les dossiers de son portefeuille et que les exercices/données déjà saisis sont conservés.

Le RPC est appelé côté application avant le chargement du suivi. Le trigger SQL maintient ensuite le rattachement lors des INSERT/UPDATE du référentiel clients.
