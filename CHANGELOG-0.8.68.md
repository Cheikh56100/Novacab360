# NOVACAB 360 — 0.8.68

## Fiabilisation des accès logiciels et correction Suivi Avis
- Corrige un import de module dupliqué dans le point d’entrée de NOVACAB Suivi Avis, susceptible de bloquer la compilation.
- Renforce le contrôle d’accès partagé : un membre explicitement suspendu ou inactif ne peut plus ouvrir un logiciel, même si une licence cabinet existe.
- Ajoute des tests de non-régression sur les statuts membres et sur l’unicité de l’import Suivi Avis.
- Aucun changement de données métier, d’abonnement, de paiement ou de licence cabinet.
- Aucune migration Supabase nécessaire : les règles serveur actives couvrent déjà le statut du membre et du cabinet.

## Validation
- Tests automatisés complets : `npm run test:all` réussi.
- Build Vite et recette navigateur non exécutés dans cet environnement (dépendances absentes).
- Optimise sept politiques RLS Paperasse / rapports fiscaux en évaluant les fonctions de session une seule fois par requête ; migration `20261216230013_novacab_rls_initplan_policy_performance_20261216` appliquée et synchronisée localement.
- Diagnostic Supabase après correction : les 7 avertissements `auth_rls_initplan` ont disparu. Restent les alertes sur les fonctions `SECURITY DEFINER` exposées (à qualifier individuellement, car plusieurs sont des RPC métier intentionnelles), la protection contre les mots de passe compromis désactivée, et deux paires de politiques permissives correspondant à des accès distincts.
