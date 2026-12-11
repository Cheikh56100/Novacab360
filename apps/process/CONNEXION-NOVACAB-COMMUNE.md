# Connexion Novacab Compta / Novacab Process

Les deux applications pointent par défaut vers le même projet Supabase que l'ancien Novacab, avec priorité aux variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY du déploiement. Le profil connecté, les permissions et la RLS Supabase restent la source d'autorité.

La passerelle Process lit les dossiers depuis public.clients et applique le filtrage métier complémentaire. Les URL SharePoint sont lues depuis les variantes sharepointUrl, sharepoint_url, lienSharepoint et lien_sharepoint.

Ne jamais ajouter de clé service_role dans le navigateur. Le coffre d'accès reste servi par sa fonction Edge sécurisée et ne doit pas être remplacé par un transfert de mots de passe en clair.
