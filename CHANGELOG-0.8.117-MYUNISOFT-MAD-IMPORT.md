# NOVACAB 360 — 0.8.117 — Import MAD MyUnisoft

## Fonctionnalités
- Nouvel onglet « Import MyUnisoft » dans NOVACAB Facturation.
- Lecture d'un export MAD JSON `data.entries` ou d'une archive ZIP contenant le JSON et les pièces associées.
- Lecture des pièces jointes MAD `File`, `Base64` et `URL` ; stockage privé des fichiers récupérés et conservation des liens GED externes.
- Reconnaissance des écritures de ventes, d'achats et détection indicative des avoirs.
- Prévisualisation avant import, détection des doublons par identifiant d'écriture MyUnisoft et historique par portefeuille.
- Conservation du JSON source de chaque écriture et des mouvements comptables associés.
- Possibilité de rattacher chaque document importé à un client NOVACAB existant.
- Import en zone dédiée : aucune facture NOVACAB existante n'est écrasée et aucune facture commerciale native n'est créée automatiquement à partir d'une écriture comptable.

## Supabase
- Nouvelle migration additive `20261218215000_novacab_myunisoft_mad_import.sql`.
- Tables `pilotage_myunisoft_import_batches` et `pilotage_myunisoft_documents`.
- Bucket privé `pilotage-myunisoft-attachments`, limites et politiques RLS par portefeuille.
- Migration fournie uniquement : elle n'a pas été appliquée sur le projet Supabase de production.

## Limites à valider avec un export réel
- Les liens GED de type `URL` sont conservés ; ils ne sont pas téléchargés automatiquement par le navigateur.
- Les pièces de type `File` sont récupérées lorsqu'elles sont incluses dans l'archive ZIP ou fournies séparément.
- Les écritures MAD sont des données comptables structurées ; elles ne contiennent pas nécessairement toutes les informations d'une facture commerciale. Elles sont donc conservées comme documents importés de référence, sans conversion automatique en facture native.
- Les ZIP chiffrés et les méthodes de compression autres que Stored/Deflate ne sont pas pris en charge.
