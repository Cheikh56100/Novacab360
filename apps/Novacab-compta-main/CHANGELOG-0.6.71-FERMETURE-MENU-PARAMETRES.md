# Novacab Compta 0.6.71 — Fermeture automatique du menu Paramètres

- Le menu profil/paramètres se ferme lorsqu'un clic ou un tap intervient à l'extérieur.
- La touche Échap ferme également le menu.
- Les interactions à l'intérieur du menu restent fonctionnelles.
- Aucun changement de données, Supabase, RLS ou Edge Function.
- Novacab Process reste inchangé : le comportement est déjà présent en 0.6.242.

## Déploiement
Remplacer le frontend Novacab Compta par cette version et redéployer. Aucun déploiement SQL ou Edge Function n'est nécessaire.
