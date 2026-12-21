# NOVACAB 360 — 0.8.148

## Correctif d'ouverture de NOVACAB Temps
- En lancement autonome, Vite utilise désormais la racine `/` au lieu d'imposer `/temps/`.
- Le HMR ne force plus le port du portail (5175) en mode autonome ; cela évite de diriger le navigateur vers le mauvais serveur WebSocket.
- En environnement unifié, le portail continue de fournir explicitement `VITE_BASE_PATH=/temps/` et le relais HMR reste sur 5175.
- README clarifié avec les deux URL de lancement.

## Vérifications
- 20 tests NOVACAB Temps réussis.
- Vérification syntaxique JSX de `src/App.jsx` réussie avec TypeScript.
- Archive source 0.8.147 lisible et sans erreur CRC.
- Build Vite non exécuté : les dépendances ne sont pas installées dans l'environnement de vérification.
