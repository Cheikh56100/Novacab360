# NOVACAB 360 — 0.8.189

## Gestion documentaire > Ressources du cabinet
Constat : les 4 fiches de ressources sont créées en base (portefeuille `axe`) mais aucun PDF n'a été déposé (`storage_path` vide) ; « Consulter » restait donc grisé sans explication.
Le dépôt des PDF est réservé aux responsables, et l'interface ne reconnaissait pas le rôle `directeur_mission` (elle attendait `directeur_de_mission`) : le bouton « Ajouter / remplacer le PDF » ne s'affichait pas. La base avait un défaut symétrique (`directeur_mission` n'était accepté que dans la colonne `roles`, pas dans `role`, et `super_admin` n'était pas accepté).

- Interface : liste de rôles responsables corrigée (admin, super_admin, expert, directeur, directeur_mission, directeur_de_mission, chef_mission, chef_de_mission).
- Nouveau bouton **Ajouter une ressource** (responsables) : titre, catégorie, description facultative, puis PDF (20 Mo max). La fiche est créée et le PDF déposé ; en cas d'échec du dépôt, la fiche est supprimée.
- Carte sans PDF : bouton « PDF à déposer » avec infobulle, mention « PDF non déposé » ; message explicatif pour les non-responsables.
- Migration `20270210140000_novacab_cabinet_resources_manager_roles.sql` : fonction `private.novacab_is_cabinet_resource_manager()` (comparaison normalisée) utilisée par la politique de gestion des fiches et par les dépôts/remplacements de PDF. **À appliquer**, sinon l'ajout peut être refusé par la base même si le bouton s'affiche.

## Validation
- Portail 56/56 (3 tests ajoutés, dont un qui vérifie que l'interface et la migration listent les mêmes rôles). Rendu et migration non exécutés ici.
