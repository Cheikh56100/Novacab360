# Suivi Avis

Extension Chrome/Edge (Manifest V3) : lit les avis de taxe foncière et de CFE, les paiements et les dettes de tous vos clients sur l'espace professionnel impots.gouv, les trie par urgence, et les exporte vers l'application de suivi des dossiers. Version dérivée de **Relève** (EUPL 1.2) : voir `NOTICE.md`.

## Installation (poste de travail)
1. Chrome ou Edge > `chrome://extensions` > activer le **mode développeur**.
2. **Charger l'extension non empaquetée** > choisir ce dossier.
3. Se connecter à l'espace professionnel (cfspro.impots.gouv.fr), cliquer sur l'icône de l'extension, lancer « Première mise à jour ».

Les données restent dans le navigateur du poste (IndexedDB). L'extension ne lit que des pages et ne modifie rien sur impots.gouv.

## Brancher l'application de suivi des dossiers
1. Dans l'application : une route `POST /api/avis` qui lit le JSON (`SCHEMA.md`). Exemple : `node examples/recepteur.js 3000 monjeton`.
2. Suivi Avis > Réglages > « Application de suivi des dossiers » : adresse `http://localhost:3000/api/avis`, jeton, cocher l'envoi automatique, « Envoyer maintenant » pour tester.
3. Sans réseau local ni route prête : « Exporter en JSON » et importer le fichier.

## Développement
- `python3 build.py` régénère `content.bundle.js` (script injecté dans impots.gouv) à partir de `lib/pdftext.js`, `lib/avistf.js`, `lib/core.js`, `content.js`. À relancer après toute modification de ces fichiers.
- `data/rvllp/` : grilles tarifaires de la révision des valeurs locatives des locaux professionnels, par département (millésime 2025 dans le fichier d'origine : à mettre à jour chaque année).
- Les sélecteurs et formulaires de lecture (`lib/core.js`, `content.js`) dépendent du site des impôts : toute évolution du site peut les casser.

## Utilisation avec NOVACAB 360

Pour la première intégration native, aucune API n'est nécessaire : dans Suivi Avis, choisissez « Exporter en JSON », puis importez le fichier `suivi-avis/1` dans le module Suivi Avis de NOVACAB Process. Le rapprochement des dossiers se fait sur le SIREN. L'envoi HTTP local décrit ci-dessus reste une passerelle historique facultative et n'est pas requis pour NOVACAB 360.
