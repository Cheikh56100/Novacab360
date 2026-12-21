# NOVACAB 360 — Correctif environnement local unifié (0.8.88)

Cette archive ajoute un démarrage local commun aux sept applications.
- `npm run dev:local` démarre les sept serveurs Vite.
- Le portail (5175) relaie les chemins `/compta/`, `/process/`, `/suivi-ago/`, `/suivi-avis/`, `/temps/`, `/facturation/` vers les serveurs applicatifs.
- OFX Bridge reste servi depuis `apps/portal/public/ofx-bridge/`.
- Le lanceur partage les variables `VITE_*` de `apps/portal/.env.local` avec les applications séparées.
- Les applications conservent leurs contrôles d'accès Supabase ; aucune permission n'est contournée.
- Aucun déploiement ni aucune mutation de Supabase distant n'a été exécuté.

Prérequis : `npm install`, puis renseigner `apps/portal/.env.local` à partir de `.env.example`.
Consulter `DEMARRAGE-LOCAL-7-APPLICATIONS.md`.

Limite : les builds Vite n'ont pas été exécutés dans cet environnement de génération (dépendances non installées ici). La configuration de proxy et les chemins sont livrés, mais doivent être validés après installation locale.
