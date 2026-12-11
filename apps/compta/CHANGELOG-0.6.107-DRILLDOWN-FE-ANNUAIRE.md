# Novacab Compta 0.6.107 — Indicateurs cliquables et socle annuaire FE

- Les indicateurs « Reste (client) », plateformes choisies, choix client, inscription déclarée, statut annuaire et qualification FE sont cliquables et ouvrent les listes correspondantes.
- Le nombre affiché et le filtre associé utilisent la même règle de calcul.
- Tous les dossiers actifs restent visibles ; le périmètre FE est « À qualifier » par défaut, sans classification automatique incertaine.
- La fiche FE affiche les régimes TVA/fiscal et la catégorie fiscale provenant du profil client partagé.
- Plusieurs plateformes par client sont prises en charge, avec usage réception/émission/les deux.
- L'historique des contrôles d'annuaire est consultable quand un connecteur serveur aura enregistré des résultats. Les statuts sont normalisés : PA active, PA à venir, PA absente, non vérifié ou erreur.
- Le statut vérifié n'est pas modifiable depuis le navigateur.

Migration commune à appliquer une seule fois depuis Process : `20270131_pilotage_fe_directory_multiplatform.sql`. La copie dans `supabase/process-migrations-reference/` est documentaire et ne doit pas être rejouée.

Tests : `npm test` — 254 réussis, 0 échec. Build Vite non vérifié (`vite` absent ; installation npm hors délai).
