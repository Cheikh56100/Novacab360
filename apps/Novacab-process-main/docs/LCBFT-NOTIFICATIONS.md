# Notifications internes LCB-FT — Phase préparatoire

## Événements couverts
- `SUBMITTED` : notification individuelle adressée aux membres du portefeuille dont les rôles figurent dans `ldm_settings.approver_roles`. Lorsque la règle des quatre yeux est active (`allow_self_approval = false`), le créateur et le soumissionnaire sont exclus des destinataires.
- `REJECTED` : notification adressée au créateur du questionnaire pour correction.
- `VALIDATED` : notification adressée au créateur après validation.
- `REVISION_STARTED` : notification adressée au créateur de la nouvelle version.

## Architecture
- Les notifications sont générées par un trigger après insertion dans `lcbft_questionnaire_events`.
- L'insertion est faite par une fonction `SECURITY DEFINER`; le navigateur n'a pas le droit d'insérer directement.
- La lecture est limitée au portefeuille courant et aux notifications adressées à l'utilisateur connecté (`user_id = auth.uid()`). Il n'existe pas de notification commune visible par tous les membres.
- Un utilisateur ne peut modifier que `read_at`.
- Le message ne contient ni réponse au questionnaire ni information confidentielle du client.

## Déploiement prudent
1. Sauvegarder la base Supabase réelle.
2. Vérifier que la migration `20261114_pilotage_lcbft_notifications.sql` est bien la prochaine migration non appliquée.
3. Examiner le SQL dans un environnement isolé si disponible.
4. Appliquer la migration sur la base réelle seulement après sauvegarde et validation.
5. Tester avec au moins trois comptes du même portefeuille : un créateur/soumissionnaire, un valideur éligible et un membre sans rôle de validation. Vérifier que seuls les valideurs éligibles reçoivent `SUBMITTED`, que l'exclusion liée aux quatre yeux est respectée, puis tester refus, validation, révision et marquage comme lu.

La migration n'est pas exécutée par le code de l'application. Aucun changement n'est apporté à la base distante lors de la préparation du projet.


## Règle de ciblage des valideurs
La notification `SUBMITTED` est créée par le trigger pour chaque ligne de `public.team` du portefeuille dont les rôles (`role` et `roles`) recoupent `ldm_settings.approver_roles`. Le ciblage utilise les mêmes conventions de rôles que `pilotage_my_roles()`. Si aucun réglage n'existe, les rôles par défaut sont `expert`, `associe`, `admin` et `super_admin`. Avec `allow_self_approval = false` (valeur par défaut), le créateur et le soumissionnaire sont exclus. Les autres événements restent adressés au créateur du questionnaire.

Cette logique est préparée dans le fichier de migration uniquement. Elle n'a pas été exécutée ni validée sur la base réelle. Elle suppose la structure `public.team(auth_user_id, portefeuille_id, role, roles)` déjà documentée dans la migration initiale ; cette hypothèse devra être vérifiée avant déploiement.


## Lecture individuelle (mise à jour)
- La table `lcbft_notifications.read_at` n'est plus utilisée par l'interface comme état de lecture.
- Chaque lecture est enregistrée dans `public.lcbft_notification_reads`, avec une clé `(notification_id, user_id)`.
- Le navigateur lit uniquement les lignes autorisées par la RLS et marque une notification via la RPC `lcbft_notification_mark_read(p_notification_id)`.
- La RPC vérifie l'accès au portefeuille et l'adresse de la notification, puis crée une ligne de lecture pour l'utilisateur connecté. Elle ne modifie pas la notification d'origine.
- L'interface fusionne les notifications visibles avec les lignes de lecture personnelles pour calculer l'état « lue / non lue ».
- Cette adaptation frontend suppose que la table, sa policy SELECT et la RPC ont été créées sur le projet Supabase cible.
