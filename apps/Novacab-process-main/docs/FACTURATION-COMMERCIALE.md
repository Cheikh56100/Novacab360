# Devis, factures et identité multi-sociétés

## Périmètre de rattachement
L'identité de l'émetteur est rattachée à `team.portefeuille_id`, qui est déjà le périmètre de travail exposé dans `workspace.member.portefeuilleId`. Les tables d'identité, devis, factures et paramètres portent toutes ce même `portefeuille_id`. Les policies RLS ajoutées vérifient l'appartenance active au portefeuille sans accorder d'accès transversal au seul motif du rôle `super_admin`.

## Migration
Appliquer après les migrations existantes, dans l'ordre :
1. migrations déjà appliquées jusqu'à `20261118_pilotage_encaissements_import_bancaire.sql`
2. `supabase/migrations/20261119_pilotage_commercial_multi_company.sql`

Cette migration est additive : elle ne supprime aucune table ni donnée. Elle crée l'identité société et les devis, étend la table des factures existante, sécurise le bucket privé `pilotage-company-logos`, et ajoute l'attribution transactionnelle des numéros à l'émission.

## Documents et conservation
Les documents conservent `client_snapshot`, `company_snapshot`, les lignes et les totaux. Les fichiers de logo ne sont pas supprimés lors d'un remplacement ; le chemin privé stocké dans l'instantané permet de retrouver le logo historique. Les modifications de contenu d'un document émis sont bloquées en base ; une correction doit passer par un avoir ou un document correctif. Les changements de statut et le montant payé restent modifiables pour le suivi.

## PDF
L'aperçu A4 utilise la fonction d'impression du navigateur (`Imprimer / PDF`). Vérifier les marges, en-têtes/pieds de page et sauts de page dans le navigateur cible avant déploiement.

## Limites connues à compléter
- L'émission attribue les numéros dans un trigger transactionnel. Le workflow d'envoi par e-mail et l'émission d'avoirs complets restent à développer.
- Le module récupère les prospects du portefeuille pour initialiser les devis, et les clients Novacab pour les factures. La conversion prospect vers client demeure le processus existant et volontaire.
- Le calculateur existant `src/ldm/pricing.js` et ses barèmes ne sont pas modifiés ; les lignes d'un devis prospect peuvent être reprises comme point de départ.
- Le logo est conservé dans un bucket privé et son URL signée est temporaire ; les instantanés conservent le chemin, pas une URL publique permanente.
- Les tests RLS multi-comptes nécessitent un projet Supabase de test et deux comptes de sociétés. Ils n'ont pas été simulés localement.
