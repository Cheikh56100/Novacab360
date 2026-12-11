# Novacab Process 0.6.37 — Espace confidentiel LCB-FT

## Livré
- Espace dédié au suivi administratif des déclarations de soupçon, distinct du registre des événements atypiques.
- Tables Supabase dédiées et politiques RLS limitant lecture et écriture aux membres actifs ayant les rôles `expert`, `associe`, `admin` ou `super_admin`.
- Journal des créations et modifications en append-only ; rattachement au dossier et métadonnées de création immuables.
- Aucun raccordement au tableau de bord, à l'historique général ou aux exports ordinaires.
- Référence vers un coffre-fort documentaire externe ; pas de dépôt du rapport complet dans ce module.

## Déploiement
Appliquer `supabase/migrations/20261207_pilotage_lcbft_declarations_confidentielles.sql` après les migrations LCB-FT précédentes.

## Limites de sécurité à traiter avant production
- Cette version apporte un cloisonnement logique serveur par RLS et rôles et un historique append-only des créations/modifications ; elle ne journalise pas les lectures et ne met pas en œuvre un chiffrement applicatif de bout en bout ni une gestion dédiée des clés.
- Le rapport lui-même doit rester dans un coffre-fort documentaire dont le chiffrement, les habilitations, les sauvegardes et les journaux d'accès ont été validés par le cabinet.
- L'interface n'est pas une transmission TRACFIN et ne remplace pas les procédures internes ou obligations applicables.
- Vérifier en recette les rôles réellement attribués dans `public.team`, les accès directs API et les politiques RLS avec au moins un compte collaborateur non habilité et un compte habilité.
- La migration doit être revue et appliquée par un administrateur Supabase ; aucun changement n'est exécuté directement sur le projet distant.
