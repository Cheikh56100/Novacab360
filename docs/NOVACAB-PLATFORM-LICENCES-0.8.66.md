# NOVACAB 360 — Contrôle des licences 0.8.66

## Correctifs

### OFX Bridge
L’application statique ne charge plus son bundle tant que le contrôle d’accès n’a pas confirmé : session Supabase valide, membre actif, licence cabinet active, absence de désactivation individuelle, logiciel actif et disponible, et route interne (`/…`, jamais `//…`).

### Contrôle PostgreSQL commun
La fonction `private.novacab_has_software_access(text)` vérifie maintenant aussi que `novacab_platform_software.launch_path` est renseigné et commence par une seule barre oblique. Les politiques RLS qui utilisent cette fonction héritent de cette condition. La migration a été appliquée sur le projet central et la définition réelle a été relue après application.

## Contrôles de sécurité observés
- Les tables de licences, catalogue, équipe, réunions cabinet et données Suivi Avis examinées ont RLS activé.
- Les politiques d’accès aux licences sont limitées au Super Admin pour les écritures catalogue et grants cabinet ; les overrides individuels sont limités aux administrateurs du portefeuille et à la licence cabinet correspondante.
- Les tables Paperasse et Suivi Avis examinées utilisent le contrôle d’habilitation logiciel dans leurs politiques RLS.
- L’audit Supabase signale encore des avertissements globaux sur des fonctions `SECURITY DEFINER` exposées et des tables internes sans policy. Ces alertes couvrent de nombreuses fonctions historiques ; aucune révocation globale n’a été faite, car cela pourrait casser des flux métier et nécessite une revue fonction par fonction.

## Limites
- Le contrôle d’accès de Process et Compta à l’ouverture de leurs applications est vérifié côté application. Les tables clients et certains référentiels sont partagés entre plusieurs modules ; il serait dangereux de bloquer globalement ces tables au niveau RLS sans matrice de dépendances complète. La licence n’est donc pas présentée comme une barrière RLS universelle sur toutes les données partagées.
- Les tests navigateur avec les comptes réels de chaque rôle et le build Vite final n’ont pas été exécutés dans cet environnement.
- Aucun abonnement, paiement, licence commerciale, dossier client ou écriture comptable n’a été modifié.
