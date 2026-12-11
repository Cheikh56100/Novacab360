# Évolution 0.6.87 — Suivi des dépôts de bilans

## Passerelle « Suivi des dépôts de bilans »
- La passerelle suit les dossiers et exercices comptables, les échéances, les dépôts, TDFC, les règlements et les formalités.
- Les 405 lignes de l’onglet `Liste des bilans` du classeur AXE-EXPERTS fourni sont préparées dans `public/data/suivi-depots-bilans-initial.json`.
- Les lignes sont conservées individuellement par numéro de ligne Excel : les clients répétés et exercices distincts ne sont pas fusionnés.
- Les valeurs d’erreur Excel sont neutralisées dans les champs importés et signalées dans les métadonnées `source_errors`.
- Une prévisualisation est obligatoire avant import. Les lignes déjà importées ne sont pas écrasées lors d’une reprise, afin de préserver les corrections opérationnelles effectuées dans Novacab.
- Les administrateurs peuvent importer un classeur XLSX/CSV, ajouter des dossiers et modifier le statut, les dates de dépôt et de sortie, TDFC, les règlements, les AG, les formalités et les commentaires.
- Les collaborateurs disposent d’une consultation seule.

## Sécurité
- Migration `20261117_pilotage_suivi_depots_bilans.sql` : lecture aux membres actifs du portefeuille ; insert/update/delete réservés aux rôles `admin` et `super_admin`.
- Le contrôle est appliqué côté interface et par RLS Supabase.
- Le masquage LCB-FT et Maintien de mission pour tous les profils reste en place ; leurs composants, migrations et données historiques ne sont pas supprimés.

## Déploiement
1. Appliquer la migration SQL `20261117_pilotage_suivi_depots_bilans.sql` dans Supabase.
2. Déployer le projet 0.6.87.
3. Ouvrir « Suivi des dépôts de bilans » avec un compte administrateur, lancer « Préparer l’import du classeur fourni », vérifier le nombre de lignes et les erreurs signalées, puis confirmer l’import.

## Limites de la reprise source
- Les données importées proviennent de l’onglet `Liste des bilans`, pas des feuilles de synthèse et tableaux croisés.
- Les formules Excel ne sont pas recalculées dans Novacab. Les valeurs mises en cache par Excel sont reprises ; les erreurs déjà présentes sont signalées.
- Les autres onglets sont conservés dans le classeur d’origine qui reste la référence d’archive.
