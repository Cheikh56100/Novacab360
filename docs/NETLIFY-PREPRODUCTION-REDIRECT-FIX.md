# Correctif Netlify — préproduction NOVACAB 360

## Changement
Le script `scripts/build-unified.mjs` ne génère plus les redirections forcées
`301!` de `/process` vers `/process/` et de `/compta` vers `/compta/`.

Les règles de réécriture SPA sont conservées :
- `/process/*` vers `/process/index.html` (200)
- `/compta/*` vers `/compta/index.html` (200)
- les autres routes vers `/index.html` (200)

## Pourquoi
Les redirections permanentes forcées peuvent entrer en conflit avec la
normalisation des barres obliques finales de Netlify. Le correctif évite cette
source possible de boucle de redirection.

## Déploiement
1. Reporter ce changement sur la branche GitHub `preproduction`.
2. Laisser Netlify reconstruire le site unifié.
3. Vérifier `/`, `/process/`, `/compta/` et aussi `/compta` et `/process`.
4. Ne modifier aucun site de production ni aucune configuration Supabase pour
   appliquer ce correctif.
