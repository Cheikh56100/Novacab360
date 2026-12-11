# Novacab Process 0.6.70 — Administration & Direction

## Fonctionnalités ajoutées
- Entrée « Administration & Direction » pour les profils habilités ; entrée « Mes demandes » pour les autres collaborateurs.
- Création de demandes reliées au portefeuille et, si besoin, à un dossier client.
- Notifications individuelles aux profils d'administration/direction lors d'une nouvelle demande, puis au demandeur lors des changements de statut ou du compte rendu.
- Centre de traitement avec statuts, priorité, échéance, responsable, checklist et compte rendu.
- Checklist initiale de sortie client : date effective, EBICS, box/matériel, facturation récurrente, impayés, abonnements, accès, documents, archivage et confirmation.
- Clôture standard bloquée tant que la checklist n'est pas complète ; clôture avec réserves autorisée uniquement si le compte rendu décrit les actions restantes et leur responsable.
- Cockpit avec indicateurs calculés à partir des demandes réelles et rubriques Coûts & charges, Clients & dossiers, Facturation, Outils & accès. Les données de coûts et de facturation ne sont pas simulées : les raccordements spécifiques restent à faire.
- Contrôle des accès côté base via RLS Supabase ; les collaborateurs ne lisent que leurs demandes, l'administration/direction lit et traite les demandes du portefeuille.

## Déploiement
1. Déployer le code de la version 0.6.70.
2. Exécuter `supabase/migrations/20261116_administration_direction_cockpit.sql` dans le projet Supabase partagé par Novacab.
3. Vérifier que les rôles utilisés dans `public.team.role` ou `public.team.roles` correspondent aux rôles habilités retenus : `admin`, `super_admin`, `expert`, `direction`, `directeur`, `associe` / `associé`.
4. Activer Realtime sur les deux tables si la publication `supabase_realtime` est gérée manuellement dans l'environnement.

## Limites explicites de cette livraison
- La checklist EBICS, box et facturation organise le travail et conserve la preuve de traitement ; elle ne déclenche pas à elle seule une résiliation auprès d'une banque, d'un opérateur ou d'un fournisseur.
- Les rubriques coûts et facturation du cockpit sont des points d'entrée/structure de pilotage ; leurs données ne sont pas encore agrégées à partir des modules source.
- L'affectation du responsable est enregistrée en texte libre (identifiant ou email) ; l'annuaire et la sélection automatique des membres seront raccordés après validation des règles d'accès à l'annuaire d'équipe.
