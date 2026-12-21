# NOVACAB 360 — Audit abonnements, catalogue et licences (0.8.65)

## Constat initial
- Le catalogue PostgreSQL dispose déjà d'une contrainte de cycle de vie (`available`, `planned`, `coming_soon`, `retired`) et d'une clé étrangère vers les familles.
- `cabinet_subscriptions.status` autorise `trialing`, `active`, `past_due`, `cancelled`, `expired`. L'interface proposait à tort `canceled` et `paused`, valeurs rejetées par PostgreSQL.
- Deux cabinets sont actifs (`axe`, `kof`) mais une seule ligne d'abonnement existe (`axe`).
- Les licences sont attribuées séparément dans `novacab_cabinet_software_access`. Le cabinet AXE dispose de Compta, Process, OFX Bridge, Paperasse, Suivi AGO et Suivi Avis.
- Avant cette version, Compta était présenté à tout membre actif et Process à tout administrateur, sans que la résolution des modules du portail ne tienne compte des licences du catalogue.

## Modifications
- La page Abonnements affiche désormais tous les cabinets, y compris les cabinets sans ligne d'abonnement, signalés « Non configuré ». Aucun plan ni statut n'est créé automatiquement.
- Les statuts de l'interface sont alignés sur les contraintes de la base.
- Compta et Process sont maintenant soumis à l'autorisation du cabinet et au droit individuel éventuel. Le Super Admin conserve l'accès de plateforme.
- Les chargeurs de référentiel de Compta et Process contrôlent eux-mêmes l'habilitation avant de charger les dossiers, ce qui protège aussi l'accès direct par URL.
- La lecture des habilitations vérifie aussi que le logiciel est actif, disponible et possède un chemin interne sûr.
- Un trigger PostgreSQL interdit l'activation d'une licence cabinet si le logiciel est inactif, non disponible, sans route, ou si sa route est externe.
- Deux contraintes PostgreSQL empêchent les chemins externes et la disponibilité sans chemin de lancement.

## Limites volontaires
- Aucun abonnement n'est créé pour KOF : le plan et les conditions commerciales ne sont pas connus.
- Aucun paiement, prélèvement, changement Stripe ou facturation n'est déclenché.
- Les licences préexistantes ne sont pas supprimées automatiquement lorsqu'un logiciel est retiré ; l'accès effectif est toutefois refusé par la vérification des habilitations.
- Les essais de connexion multi-profils en navigateur restent à effectuer dans l'environnement réel.
