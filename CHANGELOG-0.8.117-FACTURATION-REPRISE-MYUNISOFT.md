# NOVACAB 360 — 0.8.117 — Reprise Excel MyUnisoft et export de facturation

## NOVACAB Facturation
- Ajout d'un importateur du classeur Excel de facturation MyUnisoft (.xlsx).
- Reconstitution de la hiérarchie client / mois / facture / lignes de prestations.
- Récupération des numéros de pièce, dates, références de dossier, LDM, missions, millésimes, activités, libellés, périodes, quantités et montants HT / TVA / TTC.
- Rapprochement des clients par numéro de dossier, puis par raison sociale exacte ; les factures non rapprochées bloquent l'import afin d'éviter une affectation erronée.
- Reprise des avoirs et montants négatifs, avec titre PDF « AVOIR ».
- Conservation de la référence et des métadonnées source MyUnisoft, avec index unique de déduplication par portefeuille.
- Ajout d'un export Excel `.xlsx` reprenant les colonnes et la structure de l'export MyUnisoft.
- Les cellules « PDF Facture » sont des liens vers la facture NOVACAB correspondante ; l'utilisateur peut ouvrir la facture et utiliser « Imprimer / PDF » pour produire le document NOVACAB.
- Les factures reprises conservent leur numéro et leur date source ; elles ne modifient pas le compteur de numérotation des nouvelles factures.

## Base de données
- Ajout des colonnes `source_system`, `source_reference` et `source_metadata` à `public.pilotage_invoices`.
- Ajout d'un index unique partiel `(portefeuille_id, source_reference)`.
- Migration appliquée au projet Supabase « Pilotage Cabinet comptable » et vérifiée.

## Vérifications
- 13 tests unitaires Facturation réussis.
- Analyse du fichier d'exemple réel : 29 factures, 3 007,51 € HT, 601,45 € TVA, 3 608,96 € TTC.
- Concordance des totaux de lignes et des totaux facture : aucun écart détecté.
- Un avoir avec montants négatifs est reconnu.
- Export `.xlsx` ouvert et contrôlé avec 29 liens cliquables.
- Compilation Vite non exécutée dans cet environnement : dépendances du workspace non installées et installation npm interrompue par expiration du délai.
