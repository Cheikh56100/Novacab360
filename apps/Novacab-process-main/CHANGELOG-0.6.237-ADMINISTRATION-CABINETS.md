# Novacab Process 0.6.237 — Administration des cabinets

## Ajouts
- Espace Plateforme : création d'un cabinet depuis l'onglet Cabinets.
- Modification du nom et du domaine d'un cabinet existant.
- Liste d'administration enrichie avec le domaine et les indicateurs de portefeuille.
- Contrôles serveur `SECURITY DEFINER` réservés au propriétaire actif de la plateforme.
- Journalisation des consultations, créations et modifications dans `process_platform_audit_log`.
- Migration additive `supabase/migrations/20270115_process_platform_admin_cabinets.sql`.

## Sécurité et périmètre
- Aucune clé `service_role` dans le navigateur.
- Aucune modification des politiques RLS existantes.
- Aucune modification de la structure des tables métier `team`, `portefeuilles` ou `clients`.
- Aucune suppression de cabinet ou de données.
- La suspension d'un cabinet n'est pas activée dans cette livraison : elle ne sera proposée qu'après un audit exhaustif des accès directs, RPC et sessions afin de garantir réellement le blocage de tous les utilisateurs du cabinet.
- La création des utilisateurs, les invitations et les rôles cumulables restent les livraisons suivantes.

## Migration
La migration est fournie pour examen et exécution manuelle après validation. Elle n'a pas été exécutée par le développement de cette archive.
