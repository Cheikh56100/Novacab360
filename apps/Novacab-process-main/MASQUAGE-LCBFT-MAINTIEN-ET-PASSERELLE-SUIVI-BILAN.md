# Masquage LCB-FT / Maintien de mission et suivi des dépôts de bilans

## Décision appliquée dans la version 0.6.87
- LCB-FT et Maintien de mission sont masqués pour tous les profils, y compris les administrateurs.
- Leurs entrées de navigation et leurs cartes sont retirées ; l'ouverture par navigation est neutralisée.
- Les composants, sources, migrations, historiques et données restent conservés.
- Le masquage de ces deux modules dans l'interface n'altère pas leurs tables ni les politiques RLS historiques.

## Passerelle « Suivi des dépôts de bilans »
Le suivi porte sur les dépôts de bilan, et non sur la production comptable ni l'analyse financière comparative. La passerelle reprend les dossiers/exercices de l'onglet « Liste des bilans » du classeur AXE-EXPERTS fourni, puis suit les échéances, dépôts, attestations, TDFC, règlements et formalités.

- 405 lignes de dossiers/exercices sont préparées dans `public/data/suivi-depots-bilans-initial.json`.
- Les clients répétés ne sont pas fusionnés : chaque ligne source garde sa clé et son numéro de ligne Excel.
- Les valeurs en erreur sont signalées et ne sont pas importées comme des données ordinaires.
- Import avec prévisualisation ; les lignes déjà présentes ne sont pas écrasées lors d'une reprise.
- Les administrateurs seuls importent, ajoutent et modifient ; les collaborateurs consultent en lecture seule.

Appliquer `supabase/migrations/20261117_pilotage_suivi_depots_bilans.sql` avant le premier import en production.
