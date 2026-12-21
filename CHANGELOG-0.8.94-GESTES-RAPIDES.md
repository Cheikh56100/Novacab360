# NOVACAB 360 — 0.8.94 — Gestes qui font gagner du temps (points 1 à 9)

Le thème et les couleurs de marque ne sont pas modifiés (`novacab-light-theme.css` intact).
Les nouvelles feuilles utilisent uniquement les variables `--nc-*` existantes.

## Nouveaux fichiers communs (chargés par les 7 applications, après le thème)
- `packages/ui/src/novacab-shell.js` — module sans dépendance.
- `packages/ui/src/novacab-comfort.css` — styles du module, blocs de chargement, confort tablette.
- `packages/ui/tests/shell.test.js` — 12 tests.

## Les 9 points
1. **Sélecteur d'applications** : icône grille dans la barre du haut de Process, Compta, Suivi AGO, Suivi Avis, Temps, Facturation. Liste limitée aux logiciels autorisés (le portail la publie), favoris en tête, étoile pour épingler. Clic = même onglet, Ctrl/clic molette = nouvel onglet.
2. **Onglet reconnaissable** : titre « Page · Logiciel » (ex. « Planning & Échéances · Process »), icône d'onglet colorée avec une lettre propre à chaque logiciel.
3. **Récents et favoris sur le portail** : rangées « Repris récemment » et « Mes favoris » au-dessus des familles ; étoile sur chaque logiciel.
4. **Recherche globale Ctrl+K / Cmd+K** : logiciels, pages du logiciel ouvert, clients (nom ou SIREN). Un client s'ouvre dans Compta (`?client_id=`) ou Process. Aussi accessible par la loupe de la barre du haut et la fausse barre de recherche du portail. L'index clients est alimenté par Process et Compta (nom, id, SIREN uniquement, stocké dans le navigateur).
5. **Mémoire par logiciel** : dernière page ouverte et derniers filtres (listes déroulantes et champs de recherche hors formulaires et fenêtres), avec un message « Réinitialiser ». Dernier client consulté proposé dans Ctrl+K.
6. **États de chargement** : écran de démarrage en blocs gris dans les 7 `index.html`, et les messages « Chargement… » deviennent des blocs gris animés (désactivés si l'utilisateur réduit les animations).
7. **États vides avec action** : sous « Aucun… », bouton « Réinitialiser les filtres » si des filtres sont actifs, et bouton reprenant le « Nouveau / Créer / Ajouter » de la page s'il existe.
8. **Libellés** : bouton « POP » renommé « Infos cabinet » (info-bulle « Informations importantes du cabinet (POP) »). Info-bulles automatiques sur POP, CDM, AGO, AGE, FE, LM, AMR, EBICS, LCBFT, TDFC, CFE, CVAE, IS, IR.
9. **Confort de lecture** : plus aucun texte sous 12 px (1 968 déclarations `font-size`, 38 raccourcis `font:` et 11 styles en ligne relevés) ; tableaux défilables et cibles tactiles de 40 px sur tablette.

## Vérifications
- Les 7 applications se compilent.
- Tests : core 94, portail 44, UI 37, Suivi Avis 7, Suivi AGO 1, Temps 11, Compta 532 — tous réussis. Process : 754 réussis, 2 échecs déjà présents dans l'archive 0.8.93 (`budget-compact-view`, `planning-compta-visual-alignment`, tests de couleurs devenus obsolètes depuis le thème bleu).
- Essai du module dans un navigateur simulé : titre, icône, sélecteur, Ctrl+K, clients, favoris, récents, états vides, blocs de chargement, restauration de page et de filtres.

## À contrôler à l'œil dans un vrai navigateur
- Emplacement du sélecteur dans chaque barre du haut.
- Pastilles et boutons de textes passés à 12 px (badges très étroits).
- Rouverture de la dernière page et des filtres sur Process et Compta.
