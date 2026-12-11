# NOVACAB 360 — Phase 4 : audit du modèle de données client

Date : 10 décembre 2026  
Périmètre : lecture statique des sources Process et Compta fournies. Aucune connexion au Supabase distant.

## Conclusion structurante

Ne pas créer une nouvelle table `novacab_clients` ni déplacer immédiatement les données.

Les sources désignent déjà `public.clients` comme référentiel opérationnel de référence. Le profil enrichi est stocké séparément dans `public.pilotage_client_profiles`, relié par le couple `(portefeuille_id, client_id)`. Le futur contrat CORE doit agréger ces deux sources sans créer une seconde identité client.

## Cartographie des entités

| Entité | Rôle observé dans le code | Décision cible |
|---|---|---|
| `public.clients` | Dossier opérationnel : `id`, `portefeuille_id`, données historiques dans `data` JSONB, version de synchronisation | Identifiant canonique du dossier ; ne pas dupliquer |
| `public.pilotage_client_profiles` | Profil structuré : `legal`, `activity`, `leaders`, `shareholders`, `beneficial_owners`, `financials`, `contacts`, `relationship`, `source_meta`, `client_knowledge`, `honoraires` | Extension structurée du dossier, clé `(portefeuille_id, client_id)` |
| `public.team` | Identité du membre, rôle, statut, portefeuille et lien Auth | Source des responsables et droits d'accès |
| `public.ldm_prospects` | Dossiers en préparation avant ouverture d'un dossier client | Conserver séparé du référentiel des clients actifs |
| `public.process_client_budgets` | Budgets annuels et données de prestations | Domaine budget distinct, relié au client |
| `public.pilotage_client_documents` | Métadonnées de pièces client et chemin Storage | Service documentaire commun |
| `public.pilotage_client_assignment_history` | Historique des affectations | Historique append-only à préserver |
| `public.pilotage_client_fee_history` | Historique des honoraires | Historique tarifaire à préserver |
| `public.pilotage_company_identity` | Identité du cabinet/portefeuille pour devis et factures, et non identité d'un client | Ne pas confondre avec le profil client |

## Éléments directement établis par les sources

1. La migration `20261120_pilotage_client_profiles.sql` indique explicitement que `public.clients` reste la source de référence et que le profil enrichi ne duplique ni ne modifie cette table.
2. `pilotage_client_profiles` porte une contrainte unique sur `(portefeuille_id, client_id)`.
3. Les policies RLS de cette table contrôlent l'appartenance active au portefeuille et vérifient le rattachement du client au même portefeuille.
4. Les deux applications lisent `clients` et `pilotage_client_profiles` dans leurs bridges et leurs fiches client.
5. Les deux fiches client appellent la RPC `novacab_sync_client_profile` avec `p_expected_version`, un patch des données opérationnelles et un patch du profil structuré. La synchronisation atomique et le contrôle de concurrence doivent donc être conservés.
6. `pilotage_company_identity` est rattachée au portefeuille et décrit l'identité commerciale du cabinet émetteur ; ce n'est pas une identité de client.

## Écarts de gouvernance des migrations

- La migration qui crée `pilotage_client_profiles` et `pilotage_client_documents` apparaît dans le répertoire de migrations Process, pas dans celui de Compta.
- Les migrations `20270207_novacab_atomic_client_sync.sql` et `20270208_novacab_sync_concurrency_permissions.sql`, qui définissent/renforcent `novacab_sync_client_profile`, sont présentes dans Process ; les deux applications appellent pourtant cette RPC.
- Les migrations de prospects et de budgets sont également présentes dans le répertoire Process alors que Compta utilise ces domaines.
- Le répertoire `NOVACAB-360/supabase/migrations/` cible est vide à ce stade.

Ces observations ne prouvent pas que les migrations sont absentes du Supabase distant : elles indiquent seulement que la source de migration est répartie entre les deux archives. Il faut reconstituer une seule chronologie de migrations, comparer les contenus et vérifier l'état distant avant de déplacer quoi que ce soit.

## Écart de filtrage des clients à examiner

`apps/compta/src/novacabBridge.js` applique `filterNovacabClientsForMember` après le filtrage de la corbeille. `apps/process/src/novacabBridge.js` ne l'applique pas dans la version fournie. Les deux applications utilisent toutefois les mêmes données clients et le même projet Supabase.

Ce point doit faire l'objet d'un test d'autorisation dédié avant le portail unique. Le filtrage côté interface ne remplace jamais RLS ; il faut vérifier les policies distantes et les profils de droits avant de modifier ce comportement.

## Contrat logique proposé pour le package CORE

Le package `@novacab/clients` pourra exposer un objet de lecture agrégé sans imposer une nouvelle table :

- `identity` : `id`, `portefeuilleId`, `siren`, `siret`, dénomination, statut, dates de vie du dossier ;
- `legal` : forme juridique, adresse, fiscalité, exercices ;
- `activity` : code NAF, libellé officiel, secteur ;
- `contacts`, `leaders`, `relationship` ;
- `assignments` : responsables actuels et historique ;
- `operational` : informations métier conservées dans `clients.data` ;
- `profileMeta` : source, dates de mise à jour et auteur ;
- `sync` : version et état de concurrence.

L'agrégateur doit accepter les formats historiques, ne jamais écraser une valeur plus récente avec une donnée vide et ne pas transformer une absence d'information en valeur supposée.

## Prochaine étape sûre

1. Construire un inventaire exhaustif des tables, colonnes, fonctions et policies liées aux clients à partir de toutes les migrations Process et Compta.
2. Dédupliquer les migrations identiques et repérer les divergences par nom et empreinte.
3. Établir la chronologie d'application cible dans `supabase/migrations/` sans modifier les fichiers originaux.
4. Comparer cette chronologie à l'état réel du projet Supabase avant toute migration.
5. Ajouter des tests de caractérisation des droits Process/Compta, notamment le filtre par affectation.

Aucune migration SQL ni modification de données n'est autorisée par cet audit seul.
