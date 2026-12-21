# Démarrage local NOVACAB 360 — 7 applications

## Prérequis
- Node.js 20 ou 22
- npm
- Accès réseau au projet Supabase existant (la base distante n'est pas modifiée par ce démarrage).

## Première installation (à faire une seule fois)
À la racine du dossier `Novacab360-main` :

```bash
npm install
```

Créer ensuite un seul fichier `apps/portal/.env.local` à partir de `apps/portal/.env.example` et renseigner :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Le lanceur local partage automatiquement ces variables publiques avec les autres serveurs. Ne jamais mettre de clé `service_role` dans un fichier `VITE_*`.

## Démarrer l'ensemble des applications
À la racine `Novacab360-main` :

```bash
npm run dev:local
```

Ouvrir uniquement le portail :
- http://localhost:5175/

Les applications sont servies sur la même origine et sous les chemins :
- Compta : `/compta/`
- Process : `/process/`
- OFX Bridge : `/ofx-bridge/` (bundle statique du portail)
- Suivi AGO : intégré à Compta, onglet « Suivi AGO » de l'espace Juridique (`/compta/#/legal`) — plus d'application dédiée
- Suivi Avis : `/suivi-avis/`
- NOVACAB Temps : `/temps/`
- NOVACAB Facturation : `/facturation/`

Laisser le terminal ouvert. `Ctrl+C` arrête tous les serveurs.

## À savoir
- Le portail et les applications indépendantes utilisent les habilitations existantes dans Supabase. Cette configuration locale ne contourne pas les droits et ne les modifie pas.
- OFX Bridge utilise son garde d'accès existant et la session Supabase du navigateur.
- Si une application indique que le cabinet ou le profil n'a pas accès, l'administrateur doit activer le logiciel dans le catalogue et attribuer l'habilitation correspondante.
- Cette configuration est réservée au développement local ; elle ne configure aucun hébergement ni déploiement.
