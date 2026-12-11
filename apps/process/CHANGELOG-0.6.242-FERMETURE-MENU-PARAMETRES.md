# Novacab Process 0.6.242 — Fermeture du menu Paramètres au clic extérieur

## Modification
- Le menu déroulant du profil/paramètres se ferme lorsqu'un clic ou un toucher est effectué en dehors de son conteneur.
- Le menu se ferme également avec la touche Échap.
- Les clics à l'intérieur du menu continuent de fonctionner normalement.
- Le comportement est aligné sur celui du popover des notifications.

## Périmètre
- Modification limitée à `src/main.jsx` et aux numéros de version.
- Aucun changement Supabase, SQL, RLS, Edge Function ou Novacab Compta.
