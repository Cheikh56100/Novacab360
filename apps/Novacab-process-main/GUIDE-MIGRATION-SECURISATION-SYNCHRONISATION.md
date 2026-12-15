# Novacab Core — migration de sécurisation de la synchronisation

## Fichier à appliquer
`20270208_novacab_sync_concurrency_permissions.sql`

## Ordre impératif
1. Faire une sauvegarde Supabase.
2. Vérifier que les migrations préalables `20261116_role_based_dossier_access.sql`, `20261120_pilotage_client_profiles.sql`, `20261122_pilotage_lcbft_client_knowledge.sql`, `20261230_pilotage_client_fees.sql` et `20270207_novacab_atomic_client_sync.sql` sont bien présentes dans le projet commun.
3. Appliquer **une seule fois** `20270208_novacab_sync_concurrency_permissions.sql` sur le projet Supabase partagé par Process et Compta.
4. Déployer Novacab Process 0.6.320 et Novacab Compta 0.6.140.
5. Tester avec un dossier non sensible avant la généralisation.

## Règles d’écriture
- `p_expected_version` doit correspondre à `clients.sync_version`. Une version périmée renvoie `40001` et aucun changement n’est validé.
- `p_client_data_patch` ne contient que les clés modifiées. Une clé absente est conservée ; une valeur JSON `null` supprime la clé ; les autres valeurs remplacent la valeur de cette clé.
- Dans les objets du profil partagé (`legal`, `activity`, `relationship`, `source_meta`, `client_knowledge`, `honoraires`), la fusion est récursive et `null` supprime explicitement la clé.
- Les tableaux `leaders`, `shareholders`, `beneficial_owners`, `financials`, `contacts` sont remplacés en bloc lorsqu’ils sont fournis. Une liste vide efface le tableau.
- Les champs `archiveDossier`, `statutDossier`, `corbeilleDossier` et les affectations ne sont modifiables via cette RPC que par les profils reconnus gestionnaires par `pilotage_is_full_dossier_manager`.
- La suppression définitive n’est pas autorisée par cette RPC et doit rester soumise au workflow quatre yeux dédié.

## Vérifications SQL après migration
```sql
select column_name, data_type, column_default
from information_schema.columns
where table_schema='public' and table_name='clients' and column_name='sync_version';

select routine_name, security_type
from information_schema.routines
where routine_schema='public' and routine_name='novacab_sync_client_profile';

select tgname, tgenabled
from pg_trigger
where tgrelid='public.clients'::regclass and tgname='novacab_clients_sync_version_bump';
```

## Recette fonctionnelle
1. Ouvrir le même dossier dans deux sessions (Process et Compta).
2. Modifier un champ différent dans Process et enregistrer ; vérifier que la version augmente.
3. Depuis la session Compta restée ouverte, tenter d’enregistrer l’ancienne version : l’application doit afficher un conflit et ne doit pas écraser le changement Process.
4. Recharger Compta, modifier un autre champ, enregistrer et vérifier la conservation du changement Process.
5. Effacer une propriété de profil en envoyant explicitement `null` ; vérifier que la clé disparaît.
6. Envoyer un tableau vide ; vérifier que le tableau est vidé.
7. Avec un collaborateur non gestionnaire, tenter de modifier une affectation, le statut ou l’archivage : la RPC doit renvoyer `42501`.
8. Refaire le test avec un utilisateur gestionnaire autorisé.
9. Vérifier qu’une suppression définitive reste soumise à la procédure quatre yeux existante.

**Important :** les tests automatisés du code ne remplacent pas ces vérifications sur le projet Supabase réel. La migration n’a pas été exécutée sur votre base depuis cet environnement.
