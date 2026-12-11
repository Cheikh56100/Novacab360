# Novacab Process 0.6.337 — POP affichées directement et modifiables par leur auteur

- Affichage automatique des POP actives non fermées sous forme de fenêtre visible dès le chargement de l'application.
- Fermeture enregistrée par utilisateur; l'annonce reste dans le centre POP.
- Le bouton « Voir toutes les POP » ferme la fenêtre pour cet utilisateur puis ouvre le centre.
- Bouton « Modifier mon POP » affiché à l'auteur; mise à jour sécurisée par la politique RLS auteur.
- Le centre POP conserve les annonces actives et l'accusé de prise de connaissance reste distinct de la fermeture.
- Migration Supabase partagée ajoutée : `20261203_novacab_pops_dismissals.sql`. À appliquer une seule fois sur la base commune.
- Publication Realtime de `novacab_pops` activée si elle n'est pas déjà configurée.

**Limite de cette version :** les annonces sont encore publiées à l'ensemble des utilisateurs comme dans le formulaire POP existant. Le ciblage fin par service, CDM ou personne n'est pas ajouté dans cette livraison.
