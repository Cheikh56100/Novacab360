# NOVACAB 360 — 0.8.66

## Renforcement des habilitations logicielles
- Le contrôle d’accès direct à OFX Bridge vérifie désormais que le logiciel est actif, disponible et possède une route interne valide avant de charger le bundle applicatif.
- Le contrôle PostgreSQL central `private.novacab_has_software_access` applique la même exigence de route interne, en complément de l’état du catalogue, de la licence cabinet, du statut du membre et de l’éventuelle restriction individuelle.
- La migration `20261216224207_novacab_software_access_requires_internal_launch_path_20261216.sql` est appliquée et sa définition a été relue dans PostgreSQL.
- Ajout de tests de non-régression sur le garde d’accès OFX Bridge.

## Périmètre et limites de validation
- Aucun abonnement, paiement, licence commerciale, dossier client ou écriture comptable n’a été modifié.
- Les tests automatisés sont exécutés ; la connexion réelle de chaque profil et le build Vite complet restent à valider dans l’environnement navigateur de déploiement.
- Les alertes globales Supabase existantes sur des fonctions `SECURITY DEFINER` et tables internes sans policy sont conservées pour audit dédié ; elles ne sont pas neutralisées sans analyse fonctionnelle de chaque fonction.
