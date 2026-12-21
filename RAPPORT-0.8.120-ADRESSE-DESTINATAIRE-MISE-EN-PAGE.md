# Rapport de livraison — NOVACAB Facturation 0.8.120

## Modifications
- Le bandeau supérieur reprend la composition de la référence fournie : logo en haut à gauche, informations de pièce en bas à gauche et destinataire en bas à droite.
- Le bloc destinataire affiche le nom, l'adresse, le complément, le code postal, la ville et le pays.
- Les champs client du référentiel sont normalisés vers le rendu PDF ; les instantanés enregistrés des documents servent de secours pour les documents historiques.
- L'instantané prospect inclut désormais les champs d'adresse lorsqu'ils sont présents dans les données déjà chargées.
- L'option « logo uniquement » de la 0.8.119 est conservée.

## Base et données
- Version monorepo : 0.8.120.
- Aucune migration Supabase nécessaire : les changements concernent uniquement la présentation et la lecture des champs déjà disponibles.

## Vérifications
- Tests Node : 23 réussis, 0 échec.
- Vérification textuelle des éléments de rendu et des classes CSS : effectuée.
- Build Vite : non exécuté dans cet environnement (dépendances locales non installées ; ne pas considérer le build comme validé).
