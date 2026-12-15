# Novacab Compta 0.6.116 — signatures EBICS et suivi contrôle qualité

- Le parcours EBICS distingue désormais la signature du client de celle de l’expert-comptable.
- Ajout de deux indicateurs dans le suivi EBICS : mandats restant à signer par les clients et par l’expert-comptable.
- Les indicateurs comptent les banques actives non validées et se mettent à jour à partir des statuts des étapes.
- Dans chaque fiche bancaire EBICS, les deux cases sont affichées en haut de la fiche. Si une étape manque, elle est créée automatiquement lors du premier changement de case ; aucune migration n’est nécessaire pour rendre les cases visibles ou les utiliser.
- Les anciens suivis avec une étape de signature commune restent lisibles. La migration additive permet de séparer les étapes historiques en conservant leur statut initial.
- Renommage de « Contrôle qualité » en « Suivi contrôle qualité » dans la navigation, les titres et les exports concernés.

## Migration Supabase

Migration recommandée pour convertir les étapes historiques communes en deux étapes indépendantes : `20270203_pilotage_ebics_separate_signatures.sql`. Les cases de signature restent néanmoins visibles et utilisables sans cette migration.
