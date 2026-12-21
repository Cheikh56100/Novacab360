# Audit — NOVACAB 0.8.78 / barre latérale compacte

## Modifications isolées
- NOVACAB Process : rail d'icônes compact ; panneau complet au survol ou au focus clavier.
- NOVACAB Compta : même comportement, en conservant les libellés, badges, groupes et actions de navigation.
- NOVACAB 360 (portail) : menu de plateforme réduit en rail compact ; libellés visibles à l'ouverture au survol/focus.
- NOVACAB Temps : rail compact pour la navigation existante.
- NOVACAB Facturation : menu de navigation transformé en rail compact sur ordinateur.
- Suivi AGO et Suivi Avis : pas de menu latéral métier existant dans la base ; en-têtes et accès portail conservés, sans création de destinations fictives.

## Préservation fonctionnelle
Aucune modification de routes, de composants métier, de permissions, de logique Supabase, de données, de migrations ou de contrats API. Les règles responsive déjà présentes restent prioritaires sur mobile.

## Vérifications exécutées
- NOVACAB Process : 756 réussis, 1 ignoré, 0 échec.
- NOVACAB Compta : 532 réussis, 0 échec.
- NOVACAB Temps : 11 réussis, 0 échec.
- Suivi AGO : 1 réussi, 0 échec.
- Suivi Avis : 7 réussis, 0 échec.
- Socle partagé : 94 réussis, 0 échec.
- Portail : 42 réussis, 2 échecs préexistants reproduits à l'identique sur la base 0.8.77.
- Tests UI : 1 réussi, 4 échecs préexistants reproduits à l'identique sur la base 0.8.77 (`snow is not defined` et chargement du socle Snow attendu).
- Contrôle de syntaxe CSS par équilibre des accolades : 5 feuilles vérifiées, toutes équilibrées.
- Archive ZIP : intégrité vérifiée (`unzip -t`).

## Limites de validation
L'installation des dépendances a dépassé le délai disponible. Les builds Vite et une validation navigateur desktop/mobile n'ont donc pas pu être exécutés. Les tests existants ne testent pas visuellement les interactions CSS au survol.

## Isolation
La branche est construite depuis l'archive de référence 0.8.77 dans un répertoire distinct. Aucun changement n'a été appliqué à la version principale ni à Supabase. L'intégration reste soumise à validation explicite.
