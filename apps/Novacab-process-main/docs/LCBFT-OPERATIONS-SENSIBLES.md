# Opérations sensibles — Novacab Process LCB-FT

Le module permet de consigner des événements ou opérations atypiques, de documenter les faits, les vérifications et la conclusion professionnelle, puis d'assurer le suivi des suites décidées.

## Fonctionnalités
- Date, typologie d'atypisme, référence interne et montant/devise facultatifs.
- Description factuelle et source de détection.
- Analyse, vérifications, conclusion, statut, responsable et échéance.
- Association d'un justificatif du dossier client.
- Historique append-only des créations et modifications.
- Cloisonnement RLS par portefeuille, dossier et client.

## Principes de traitement
Un événement atypique n'est pas automatiquement une opération suspecte. Le module ne calcule aucun score et ne prend aucune décision automatique. L'analyse et les suites relèvent des personnes compétentes du cabinet.

**Ne jamais saisir dans ce module d'information relative à une éventuelle déclaration de soupçon, à son existence ou à son contenu.** Le registre est destiné aux faits, contrôles et suites internes qui peuvent être consignés sans révéler une éventuelle déclaration.

## Déploiement
Appliquer `supabase/migrations/20261125_pilotage_lcbft_sensitive_operations.sql` après les migrations LCB-FT précédentes.
