# 0.6.234 — Vue Direction · cabinet / Mes dossiers

- Ajout d’un sélecteur de périmètre pour les profils expert et directeur de mission.
- Mode direction : dossiers du portefeuille du membre.
- Mode Mes dossiers : uniquement les affectations collaborateur, expert, chef de mission et assistant, par identifiant puis par nom normalisé. Le rôle directeur n’élargit jamais ce périmètre.
- Les profils admin et super_admin conservent la vue complète sans sélecteur. Les autres rôles conservent le filtrage individuel existant.
- Les membres inactifs, dossiers en corbeille, dossiers sans portefeuille membre explicite et dossiers d’un autre portefeuille sont exclus.
- Le mode est un filtre d’affichage côté client. **Il ne restreint pas l’accès technique côté Supabase : la RLS reste l’autorité et n’a pas été modifiée.** Un directeur conserve donc ses droits RLS actuels sur le portefeuille complet, même en mode « Mes dossiers ».
- Aucune migration SQL rejouée ou modifiée.
