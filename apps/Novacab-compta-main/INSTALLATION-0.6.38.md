# Installation — Novacab Compta 0.6.38

1. Décompresser `Novacab-Compta-0.6.38.zip` dans un nouveau dossier.
2. Remplacer le contenu de l'ancien dossier de projet par le contenu du dossier `compta` de l'archive (ou utiliser directement ce dossier comme nouveau projet).
3. Conserver le fichier `.env` / `.env.local` actuel contenant les paramètres Supabase.
4. Dans le dossier du projet, exécuter `npm install`, puis `npm run dev`.

Aucune requête SQL ni migration Supabase supplémentaire n'est nécessaire pour cette version.

Les nouvelles données IS, IR, CFE et CVAE sont stockées dans les champs JSONB déjà existants de la fiche client et du profil partagé. La fiche client comporte désormais un onglet « Fiscalité » qui lit et enregistre les mêmes données que les tableaux TVA & Fiscalité.

Après installation, vérifier un dossier test dans IS, puis ouvrir sa fiche client > Fiscalité et vérifier que les mêmes montants, statuts et dates sont visibles. Modifier une valeur depuis la fiche client, enregistrer, puis revenir au tableau fiscal pour confirmer la synchronisation.
