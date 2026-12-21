# NOVACAB 360 — 0.8.63

## Habilitations collaborateurs et sécurité RLS

- Les droits individuels affichent désormais le droit effectif : héritage du cabinet en l’absence de dérogation, refus explicite si une dérogation désactivée existe.
- Les logiciels non actifs ou dont le cycle de vie n’est pas `available` sont affichés comme indisponibles et ne peuvent pas être accordés individuellement.
- La politique RLS permissive `novacab_all_cabinet_team` est supprimée. La lecture reste possible dans le périmètre du cabinet ; INSERT, UPDATE et DELETE sont réservés au Super Admin ou à l’administrateur actif du cabinet via le helper sécurisé.
- Aucun rôle ni droit utilisateur n’a été modifié dans les données.
- Aucun paiement, abonnement ou dossier client n’a été modifié.

## Vérifications

- Suite complète : 1 459 tests réussis, 1 ignoré, 0 échec.
- Transpilation JSX vérifiée séparément.
- Migration RLS appliquée et policies relues dans Supabase.
