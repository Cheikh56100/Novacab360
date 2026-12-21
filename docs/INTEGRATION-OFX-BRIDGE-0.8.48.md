# Intégration OFX Bridge — NOVACAB 360 0.8.48

## Résultat
OFX Bridge est intégré au portail NOVACAB 360 sous `/ofx-bridge/`.
Une carte « OFX Bridge » est affichée à tous les membres dont le profil NOVACAB est actif.
Les profils inactifs ne reçoivent pas l'accès depuis le portail.

## Fonctionnement conservé
- L'application OFX Bridge est conservée dans `apps/portal/public/ofx-bridge/`.
- Le parsing des relevés PDF reste exécuté dans le navigateur via Pyodide/Web Worker.
- Le moteur `engine.py`, le worker, les assets PDF.js, le bundle JS et le CSS sont servis sous le chemin dédié `/ofx-bridge/`.
- Les chemins du worker et de PDF.js ont été adaptés pour ne pas entrer en collision avec les assets du portail.
- Aucun PDF n'est envoyé à un serveur par le mécanisme de parsing local de cette version.

## Authentification — limite à connaître
Le bundle OFX Bridge fourni contient encore son propre écran de connexion/inscription et référence un projet Supabase distinct de celui du portail NOVACAB. L'accès à la carte est contrôlé par le profil actif NOVACAB, mais l'application OFX peut demander une seconde connexion. Le SSO commun et le rattachement au projet Supabase NOVACAB sont laissés à la phase de réorganisation, afin de ne pas modifier silencieusement les comptes ou les données d'un autre projet.

## Données et déploiement
- Aucune migration Supabase n'a été ajoutée ou exécutée.
- Aucun secret Supabase n'a été ajouté au dépôt.
- La commande `npm run build:unified` inclut les fichiers `public/` du portail dans le build unifié.
- Pyodide est chargé depuis son CDN : une connexion Internet est nécessaire au premier chargement du moteur.

## Vérifications
- Tests portail : 7 réussis, 0 échec.
- Compilation syntaxique Python du moteur : réussie.
- Build Vite complet non exécuté dans cet environnement (dépendances npm non installées).
