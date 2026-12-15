# 0.6.276 — Préparation du connecteur MyUnisoft et rentabilité client

## Périmètre
- Intégration réalisée exclusivement dans **Novacab Process**. Novacab Compta n'est pas modifié.
- Nouvelle interface Applications connectées pour configurer MyUnisoft par portefeuille.
- Les identifiants API sont envoyés à une Supabase Edge Function, chiffrés AES-GCM côté serveur, puis stockés dans une table inaccessible aux rôles `anon` et `authenticated`.
- Le contrôle de connexion utilise `GET /api/v1/key/info?mode=extended`, puis `GET /api/v1/society`.
- Une prévisualisation non destructive utilise `POST /api/v1/entries?type=e` pour un dossier sélectionné. Elle journalise le nombre d'écritures et la répartition par journal, sans créer ni modifier de factures ou d'encaissements Novacab.
- Les données MyUnisoft restent en lecture seule pendant cette phase. Aucun champ Novacab maître n'est écrasé.

## Migration
Appliquer `supabase/migrations/20270120_process_myunisoft_connector.sql` après les migrations précédentes.

## Variables serveur obligatoires
Configurer dans les secrets Supabase Edge Functions :
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `MYUNISOFT_ENCRYPTION_KEY` : secret aléatoire d'au moins 32 caractères. Ne jamais le placer dans Vite, Netlify public env ou le navigateur.

Déployer la fonction `process-myunisoft` après avoir appliqué la migration.

## Configuration MyUnisoft
Le cabinet doit fournir le Bearer API Token et la clé `X-Third-Party-Secret` déjà utilisées par le flux Power BI. Ne pas les transmettre dans un chat ou un dépôt de code ; les saisir uniquement dans le formulaire sécurisé Novacab Process après déploiement de la fonction.

## Limites connues de cette version
- Le connecteur valide les autorisations et permet une prévisualisation des écritures d'un dossier.
- L'import définitif des factures et règlements, le rapprochement par compte 411 / lettrage et le calcul de rentabilité alimenté par MyUnisoft ne sont pas encore activés. Ils nécessitent de valider le schéma réel des écritures et les comptes/journaux utilisés par le cabinet sur une prévisualisation.
- Aucune donnée de facturation ou d'encaissement existante n'est modifiée par cette version.

## Documentation API consultée
- https://docs.api.myunisoft.fr/ — `GET /key/info`, `GET /society`, `POST /entries?type=e`.
- https://partners.api.myu.fr/documentation.html — authentification Bearer + `X-Third-Party-Secret`, accès société/cabinet et en-tête `society-id`.
