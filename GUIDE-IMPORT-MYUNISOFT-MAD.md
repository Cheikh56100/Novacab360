# Guide — Importer les documents MyUnisoft dans NOVACAB Facturation

## 1. Préparer l'export

Utiliser un export complet du dossier MyUnisoft au format MAD JSON, version 1.0.0. Le fichier doit contenir `data.entries`.

Deux formats sont acceptés :
- une archive `.zip` contenant l'export MAD `.json` et les fichiers associés référencés par les pièces jointes de type `File` ;
- le fichier `.json` seul, accompagné des PDF/images téléchargés depuis la GED et sélectionnés dans le champ « Pièces jointes complémentaires ».

Un lien GED de type `URL` est conservé comme lien source. Il n'est pas téléchargé automatiquement par le navigateur, car son accès peut nécessiter une authentification MyUnisoft.

## 2. Importer

1. Ouvrir NOVACAB Facturation.
2. Ouvrir l'onglet « Import MyUnisoft ».
3. Sélectionner le ZIP MAD ou le JSON.
4. Pour un JSON seul, ajouter les fichiers PDF/images correspondants si disponibles.
5. Vérifier l'aperçu des achats, ventes, avoirs, montants et pièces jointes.
6. Cliquer sur « Importer les documents ».
7. Associer les documents aux clients NOVACAB existants dans le registre d'import.

## 3. Ce qui est conservé

- identifiant d'écriture MyUnisoft et numéro de facture lorsqu'il existe ;
- journal, date, échéance, devise et tiers ;
- mouvements, comptes, montants, lettrage et analytique ;
- références et fichiers joints ;
- écriture MAD source complète.

Les doublons sont ignorés sur la base de l'identifiant d'écriture MyUnisoft dans le portefeuille courant.

## 4. Important

MAD est un format de données comptables. Une écriture comptable et sa pièce PDF ne contiennent pas nécessairement toutes les données d'une facture commerciale éditable. NOVACAB les conserve donc d'abord dans le registre d'import MyUnisoft. Aucune facture native existante n'est écrasée et aucune facture commerciale NOVACAB n'est créée automatiquement.

Les pièces `URL` sont des liens externes ; les pièces `File` sont extraites de l'archive ou rapprochées des fichiers fournis ; les pièces `Base64` sont décodées puis stockées dans le bucket privé du portefeuille.
