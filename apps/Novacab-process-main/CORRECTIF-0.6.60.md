# Novacab Process 0.6.60 — lisibilité des rapports PDF

## Modifications
- Refonte des règles d'impression A4 des rapports : grilles de fiches collaborateur et dossier en deux colonnes, tailles et espacements homogènes.
- En-têtes de fiches autorisés à revenir à la ligne sans chevauchement ; SIREN maintenu sur une seule ligne.
- Informations des dossiers présentées en blocs compacts sur deux colonnes.
- Tableaux imprimés avec largeur maîtrisée, cellules alignées en haut et retours à la ligne contrôlés.
- Lignes de tableaux et fiches protégées contre les coupures au milieu.
- Suppression des blocs de répartition sans aucune donnée, afin d'éviter les pages presque vides.
- Suppression des sauts de page forcés inutiles entre les sections du rapport.

## Contrôles
- Tests automatisés : 233/233 réussis.
- Archive ZIP vérifiée.
- Build Vite non exécuté : le binaire `vite` n'est pas installé dans l'environnement de préparation.
- Aucun changement de schéma ou de données Supabase.
