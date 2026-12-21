# NOVACAB 360 — 0.8.59

## Cycle de vie des cabinets et sécurisation des accès

- Ajout du statut actif/suspendu sur chaque cabinet dans le centre Super Admin.
- Ajout d'une lecture de la liste complète des cabinets strictement réservée au Super Admin.
- Application effective de la suspension : les fonctions centrales de résolution du portefeuille et de vérification des membres/admins ignorent les cabinets suspendus.
- Conservation de l'accès d'administration du Super Admin pour réactiver un cabinet.
- Correction de la mise à jour du statut : la table `portefeuilles` ne possède pas de colonne `updated_at`.

Les migrations correspondantes sont incluses dans `supabase/migrations/` et ont été appliquées au projet central.
