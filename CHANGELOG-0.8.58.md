# NOVACAB 360 — 0.8.58

## Activation des espaces de gestion du portail

- Remplacement de l'écran provisoire commun par des espaces de données connectés pour la gestion des cabinets, catalogue logiciel, utilisateurs/droits, abonnements/licences, collaborateurs, dossiers, logiciels autorisés, activité et paramètres plateforme.
- Ajout de la création de cabinets et de fiches logicielles depuis le centre Super Admin.
- Gestion des statuts et rôles collaborateurs dans le périmètre autorisé.
- Attribution des logiciels à un cabinet, en tenant compte du catalogue et des autorisations RLS.
- Consultation des abonnements, dossiers et événements d'activité depuis les tables existantes.
- Ajout de `novacab_platform_settings`, table de paramètres JSONB réservée au Super Admin, avec RLS.
- Correction préalable des politiques d'attribution logicielle individuelle : le logiciel doit être autorisé pour le cabinet et le membre doit appartenir au cabinet actif.

## Limites explicites

- L'invitation et la création d'identités Supabase Auth nécessitent un flux serveur sécurisé ; aucun compte Auth n'est créé depuis le navigateur.
- La rubrique Activité lit `activity_log`; elle ne crée pas de faux événements.
- Aucun logiciel en préparation n'est automatiquement activé.
- Aucun build Vite n'a été validé dans cet environnement : l'installation npm a dépassé le délai disponible. Les tests Node du portail ont été exécutés.

## Correctif de gestion des cabinets — 16/12/2026
- Ajout du statut actif/suspendu sur les cabinets, avec affichage et bascule depuis Mes cabinets.
- Lecture de la liste complète des cabinets réservée au Super Admin.
- Suspension effectivement appliquée aux fonctions centrales de résolution du portefeuille et de vérification des membres/admins : un cabinet suspendu ne donne plus accès aux données métier à ses membres ; le Super Admin conserve l'accès d'administration.
- La mise à jour du statut n'envoie pas de colonne `updated_at` inexistante sur `portefeuilles`.
