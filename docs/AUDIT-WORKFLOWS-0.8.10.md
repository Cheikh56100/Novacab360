# Audit des workflows — NOVACAB 360 v0.8.10

## 1. Transitions et reprises de dossiers

### Contrôles serveur présents dans les migrations de référence

- Chaque dossier d'un transfert groupé reçoit sa propre ligne de transition et son historique.
- La date d'effet, le motif et les éléments de passation sont obligatoires.
- Le repreneur doit être membre actif du portefeuille et confirmer la passation.
- Les transferts de chef de mission/directeur de mission et les transferts groupés passent par une validation de pilotage distincte.
- Le demandeur ne peut pas valider sa propre transition.
- L'application est conditionnée au statut programmé et à l'arrivée de la date d'effet.
- La fonction d'application verrouille le dossier, compare l'affectation courante à l'affectation précédente enregistrée, met à jour les clés historiques encore présentes et ajoute l'historique individuel.
- La création est limitée au responsable actuel ou à un profil de pilotage/délégataire habilité.
- Les délégations sont nominatives, limitées dans le temps et révocables.

### Mutualisation effectuée

`@novacab/workflows` centralise les quatre affectations, les alias historiques, la validation de saisie, le payload de transition et l'API RPC des délégations. Les interfaces restent dans chaque application ; les contrôles d'autorisation restent dans Supabase.

## 2. Suppression définitive des clients — règle des quatre yeux

Les migrations sources conservent les garde-fous suivants :

- la demande et la validation sont deux actions distinctes ;
- seuls les profils habilités peuvent consulter et approuver les demandes ;
- l'approbateur doit appartenir au portefeuille, sauf super-administrateur ;
- `requested_by` ne peut pas être égal à `auth.uid()` lors de l'approbation ;
- la demande est verrouillée (`FOR UPDATE`) avant approbation ;
- la suppression physique est appelée depuis la RPC d'approbation et l'audit est rattaché à la demande et à l'approbateur.

Aucune règle de quatre yeux n'a été déplacée dans l'interface ni remplacée par une simple validation JavaScript.

## 3. Fin de mission

### Constat

Avant cette livraison, la création/modification d'une demande et l'ajout de son événement historique étaient des requêtes séparées. La suppression logique suivait également deux opérations indépendantes. Un échec intermédiaire pouvait donc désynchroniser la demande et son journal.

### Correction livrée dans le source

La migration `20261211_novacab360_atomic_fin_mission_workflows.sql` introduit :

- `pilotage_save_fin_mission` : contrôle de session, membre actif, portefeuille, client lié, structure JSON et date effective ; création/modification et journal dans la même transaction ;
- `pilotage_archive_fin_mission_request` : contrôle du portefeuille, verrouillage après contrôle d'accès, archivage logique et événement dans la même transaction ;
- retrait des privilèges directs des rôles API sur les écritures de demandes et du journal ;
- garde empêchant le changement de statut d'une demande déjà archivée.

Le passage au statut « clôturée » reste assuré par `pilotage_update_fin_mission_status`, qui synchronise le statut de mission, l'archivage/restauration du client et le journal dans la même transaction.

### Confidentialité

Le document exporté n'inclut pas les champs de conformité internes ni le contenu d'une éventuelle déclaration de soupçon. Les champs saisis restent limités aux informations administratives et aux diligences non confidentielles de clôture.

## 4. Administration

Les fichiers `administration/permissions.js` sont identiques entre Process et Compta. Les façades API ne le sont pas entièrement : Process expose une action de mise à jour des signatures EBICS depuis le registre administratif, tandis que Compta conserve un contrat de lecture plus restreint. Cette différence est maintenue volontairement ; les mutualiser sans harmoniser d'abord le périmètre fonctionnel pourrait exposer une action dans un espace qui ne la propose pas.

## 5. Limites de validation

- Les tests automatisés valident les contrats de source et les règles pures, mais ne remplacent pas des tests d'intégration avec des comptes réels.
- La migration 0.8.10 est copiée dans le dossier central, dans Process et dans les références SQL de Compta ; elle n'a pas été appliquée au projet Supabase.
- Les builds Vite n'ont pas été lancés dans cet environnement.
- Aucun dossier client réel n'a été transféré, clôturé ou supprimé pendant cet audit.
