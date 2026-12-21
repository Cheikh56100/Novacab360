# NOVACAB 360 — 0.8.147

## NOVACAB Suivi AGO et Suivi Avis reprennent l'identité visuelle de NOVACAB Compta et Process
- Les deux applications chargent la même pile de feuilles, dans le même ordre, que NOVACAB Process : socle commun `base.css`, puis la feuille de l'application, puis `design-system`, `brand`, `layout`, et le socle de marque commun.
- Suivi AGO conserve le module `ageAgo.css`, identique dans Process et Compta : son rendu reste donc celui de Process.
- Feuilles `style.css` des deux applications : couleurs en dur remplacées par les jetons partagés (`--surface`, `--text`, `--accent`, `--nc-success`, `--nc-warning`, `--nc-danger`…). Suppression des variables de couleur locales et de l'import de police en double.
- Aucun changement fonctionnel, de droits, de données ou de requêtes.

## Vérification
- Compilation esbuild des feuilles et des points d'entrée (dépendances `@supabase` et `@novacab` externalisées).
- Tests : Suivi AGO 3/3, Suivi Avis 9/9.
- Contrôle visuel à faire dans le navigateur (1440 px, 1024 px, 390 px), en comparaison avec Compta et Process.
