# Novacab Process 0.6.38 — kit de recette sécurité LCB-FT

## Livré
- Procédure de recette sécurité pour l'espace confidentiel de déclarations de soupçon (comptes habilité, collaborateur et autre portefeuille).
- Matrice de tests positifs et négatifs : RLS, accès API direct, historique append-only, immutabilité, désactivation de compte, exports et historique général.
- Requêtes SQL de diagnostic en lecture seule dans `supabase/diagnostics/20261207_lcbft_confidential_security_readonly.sql`.
- Limites explicitement documentées : pas de journalisation exhaustive des consultations ni de chiffrement applicatif dédié à ce stade.

## Exécution
Suivre `docs/RECETTE-SECURITE-LCBFT-0.6.38.md` dans un projet Supabase de recette avec des comptes distincts. Les requêtes de diagnostic inspectent les objets et privilèges ; elles ne remplacent pas les tests REST avec les JWT des comptes de recette.

## Statut
Cette livraison fournit le kit de recette ; elle ne certifie pas les droits du projet Supabase distant. Aucune migration distante ni modification de base n'a été exécutée. La mise en production reste conditionnée à l'exécution et à la validation des tests, ainsi qu'à la validation du coffre externe et de la journalisation des consultations.
