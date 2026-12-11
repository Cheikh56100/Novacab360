# Alignement Novacab Normal / Novacab Process — cible retenue

## Répartition des rôles applicatifs

- **Novacab Normal** est l'application de production comptable utilisée au quotidien par les comptables.
- **Novacab Process** reste l'application d'administration, de direction et de pilotage du cabinet.
- Les deux applications utilisent le même projet Supabase, le même référentiel clients/collaborateurs et les mêmes identifiants de dossier.
- Novacab historique est temporaire et sera retiré seulement après migration, comparaison et validation.

## Passerelles métiers dans Novacab Normal

Novacab Normal reprend les sept entrées et les vrais modules de la passerelle de Process :

1. Outils administratifs (dont EBICS) ;
2. Suivi documents clients ;
3. Création de clients ;
4. Suivi des dépôts de bilans ;
5. Reprises de dossiers ;
6. Fin de mission ;
7. AGE / AGO.

Les anciennes entrées de premier niveau « Demandes à l’administration », « Suivi EBICS » et « AGE / AGO » ont été retirées du menu. Leurs fonctionnalités présentes dans la passerelle sont regroupées dans les modules repris.

## Référentiel et synchronisation

- `src/novacabBridge.js` réutilise la passerelle de lecture de Process pour charger les clients et le membre connecté depuis Supabase.
- `src/novacabMapping.js` et `src/clientStatus.js` reprennent la normalisation des dossiers, des affectations et de la corbeille.
- `src/dossierAccess.js` centralise le filtrage applicatif du portefeuille dans Novacab Normal ; la RLS Supabase demeure l'autorité de sécurité.
- Le chargement des clients est paginé par lots de 500 dans les deux parcours de lecture, sans plafond fixe de 1 000 dossiers.
- Les modules métiers repris conservent leurs tables et RPC de Process ; aucun deuxième référentiel client n'est créé.

## Droits et sécurité

Les droits comptables et administratifs configurés par le cabinet sont hors périmètre de cette étape et doivent être préservés. Aucun changement de rôles ni de politique RLS n'a été introduit ici.

## Migrations

Les migrations métiers de Process identifiées comme dépendances sont conservées dans `supabase/process-migrations-reference/`, hors du dossier de migrations actives. Le Supabase étant déjà utilisé par Process, elles ne doivent pas être rejouées à l'aveugle. Voir `MIGRATIONS-PASSERELLES-A-VERIFIER.md`.

## Validation

- Tests Node : 31 tests attendus après réintégration des tests `dossierAccess` ;
- contrôle syntaxique des fichiers JS/JSX par TypeScript : aucun diagnostic syntaxique ;
- contrôle des imports relatifs : aucune dépendance locale manquante ;
- compilation Vite et tests de bout en bout Supabase à réaliser dans l'environnement du cabinet, les dépendances npm n'ayant pas pu être installées dans l'environnement de préparation.
