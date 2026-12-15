# Coffre-fort partagé Compta / Process — installation et import

## Fonctionnement
- Les deux applications utilisent les tables Supabase `client_access_vaults`, `client_access_credentials` et `client_access_vault_audit`.
- Le coffre est indexé par le même `clients.id` et le même `portefeuille_id` dans les deux applications.
- Les métadonnées (plateforme, identifiant, URL, notes) sont chiffrées par la fonction Edge `client-access-vault`.
- Aucun mot de passe n'est demandé, affiché ou enregistré. Les anciens champs `password`, `motDePasse` et `secret` sont supprimés lors du chargement et du rechiffrement d'une entrée existante.
- Les réponses aux questions secrètes Q/R du fichier source sont également exclues de l'import.

## Déploiement Supabase (à faire une seule fois)
1. Vérifier que les deux migrations `20261122_novacab_client_access_vault.sql` puis `20261122_novacab_compta_018_vault.sql` sont appliquées dans cet ordre au projet Supabase partagé.
2. Déployer la fonction Edge `client-access-vault` depuis l'un des deux dossiers : `supabase functions deploy client-access-vault`.
3. Vérifier que le secret `NOVACAB_VAULT_MASTER_KEY` est configuré dans Supabase (clé aléatoire de 32 octets encodée en base64). Ne pas la mettre dans Netlify ni dans le dépôt.
4. Déployer les deux sites Netlify avec leurs nouveaux ZIP.

## Import Excel (une seule fois)
Le fichier `scripts/import-coffres-sans-mots-de-passe.json` contient les 192 accès regroupés par 71 SIREN. Il ne contient ni la colonne mot de passe ni les réponses Q/R des notes.

Exécuter le script depuis un terminal Node.js 18+ avec ces variables d'environnement :
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_ACCESS_TOKEN` : jeton Bearer d'une session utilisateur habilitée à gérer le coffre et ayant accès aux dossiers concernés.
- `NOVACAB_PORTEFEUILLE_ID` : identifiant du portefeuille partagé.

Puis lancer : `node scripts/import-client-access-vault.mjs`

L'import recherche chaque dossier par le SIREN dans `clients.data->>siren`, vérifie les droits d'accès et ignore les clients déjà marqués comme importés. Le résultat affiche les entrées importées, ignorées et les SIREN non rapprochés. Vérifier les SIREN non rapprochés avant tout nouvel import.

## Important
Le déploiement des ZIP et l'exécution de la migration/import Supabase restent des opérations à effectuer dans les comptes Netlify et Supabase du cabinet ; elles ne sont pas exécutées depuis ce paquet.
