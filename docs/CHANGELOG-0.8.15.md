# NOVACAB 360 — Version 0.8.15

## Suivi Avis — persistance partagée

- Enregistrement des imports Suivi Avis dans Supabase NOVACAB, sans API fiscale externe.
- Historique des campagnes, conservation des imports précédents et détection idempotente des fichiers déjà importés par empreinte SHA-256.
- Rapprochement SIREN côté serveur, uniquement lorsqu’un dossier correspond de manière unique.
- Les imports des collaborateurs sont limités aux dossiers accessibles selon les affectations existantes.
- Les dossiers non rapprochés ou ambigus ne sont conservés que pour les profils disposant du périmètre complet du portefeuille.
- RLS sur les deux tables ; les écritures passent exclusivement par une RPC SECURITY DEFINER avec `search_path` fixé.
- L’interface recharge le dernier import et permet d’actualiser les données partagées.

## Migration

Migration additive à appliquer avant utilisation :
`supabase/migrations/20261211003500_novacab360_suivi_avis_persistence.sql`.

Elle crée deux tables, leurs index et politiques RLS, ainsi que la RPC `pilotage_import_tax_notices`. Aucune migration n’a été exécutée sur le projet distant pendant cette livraison.

## Tests

- CORE : 74 tests réussis.
- Process : 770 tests réussis, 1 ignoré.
- Compta : 320 tests réussis.
- Total : 1 164 tests réussis, 1 ignoré, 0 échec.
- Builds Vite non exécutés : dépendances applicatives absentes de l’environnement (`vite` non installé).
