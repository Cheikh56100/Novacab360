# Configuration SharePoint / Microsoft Graph

L'Edge Function `sharepoint-scan` attend les secrets suivants dans Supabase Edge Functions :

- `MS_TENANT_ID` : identifiant du tenant Microsoft Entra.
- `MS_CLIENT_ID` : identifiant de l'application Entra.
- `MS_CLIENT_SECRET` : secret de cette application.
- `MS_SHAREPOINT_DRIVE_ID` : identifiant du drive / document library SharePoint.
- `MS_SHAREPOINT_ROOT_PATH` : chemin, relatif à la racine du drive, qui contient les dossiers clients.
- `MS_SHAREPOINT_CLIENT_FOLDER_KEY` : `name` (défaut), `siren` ou `client_id`, selon le nom exact des dossiers clients.

Le chemin recherché est :

`<MS_SHAREPOINT_ROOT_PATH>/<identifiant dossier client>/DP/Lettre de mission`

L'application Microsoft doit avoir une permission applicative Microsoft Graph de lecture sur le site/drive concerné (préférer `Sites.Selected` avec autorisation explicite du site si l'architecture Microsoft le permet). Le secret ne doit jamais être placé dans le code source, dans le navigateur ou dans les archives.

Le scanner liste les fichiers directement présents dans le dossier `Lettre de mission`. Il gère la pagination Graph, les doublons de nom client et les dossiers manquants. Il indexe le fichier comme `detected` ; il ne conclut pas à une signature valide à partir du seul nom ou de la présence du fichier.

À configurer avant déploiement :
1. Créer l'application Entra et lui accorder la lecture du site/drive ciblé.
2. Renseigner les secrets dans Supabase.
3. Confirmer le chemin racine et le mode de nommage des dossiers clients.
4. Déployer `sharepoint-scan`.
5. Tester sur un petit portefeuille pilote, contrôler les correspondances et les doublons.
6. Ajouter ensuite une planification périodique contrôlée (Edge Function scheduler/cron) et l'écran Novacab de consultation.

Aucun identifiant ou secret n'a été prérempli dans le code.
