# Déploiement séparé de Novacab Process

1. Créer un nouveau site d'hébergement pour Pilotage, distinct du site Novacab.
2. Définir les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les valeurs publiques du même projet Supabase que Novacab. Ne jamais renseigner `service_role`.
3. Ajouter le domaine Pilotage aux URL autorisées dans Supabase Auth (Site URL / Redirect URLs) sans retirer les URL de Novacab.
4. Construire avec `npm run build` et publier le dossier `dist/` avec un fallback SPA vers `index.html`.
5. Tester avec plusieurs profils réels : administrateur de cabinet, expert/chef de mission et collaborateur, pour confirmer que RLS retourne exactement leur périmètre attendu.
6. N'activer aucun flux d'écriture avant validation des policies et du modèle de données Pilotage.

Le lien contextuel de référence sera `/?client_id=<id-client>`. Le paramètre ne constitue jamais une autorisation : la session et RLS décident si le dossier peut être lu.

## Mise à jour v0.6.1 — suivi d'envoi et de signature

Après les migrations LDM initiales, admin et identité visuelle, appliquer `supabase/migrations/20261108_pilotage_ldm_delivery.sql` dans Supabase SQL Editor. Cette migration ajoute les dates d'envoi et de signature, l'adresse du destinataire, la référence de signature et le chemin d'archive du PDF signé. Elle expose la fonction RPC `ldm_delivery_transition`, limitée au portefeuille courant.

Le statut « Envoyée » est enregistré après envoi externe par le cabinet. Le statut « Signée » est enregistré après réception du document signé. Aucun email ni parapheur électronique n'est déclenché par cette version ; aucune pièce jointe signée n'est transférée automatiquement vers un stockage.

## V0.6.2 — intégration Yousign v3 (activation facultative)

La passerelle serveur `supabase/functions/yousign-create` crée une demande, téléverse le PDF fourni, ajoute un signataire et son champ de signature, puis active la demande Yousign. `yousign-sync` relit le statut et fait passer la mission à « signée » lorsque Yousign retourne `done`.

1. Appliquer aussi `supabase/migrations/20261109_pilotage_ldm_yousign.sql` après les migrations précédentes.
2. Déployer les Edge Functions `yousign-create` et `yousign-sync` (et le fichier partagé `_shared/cors.ts`).
3. Configurer dans Supabase les secrets `YOUSIGN_API_KEY` et, pour les tests, `YOUSIGN_API_BASE_URL=https://api-sandbox.yousign.app/v3`. En production, utiliser `https://api.yousign.app/v3`. Ne jamais placer la clé Yousign dans une variable `VITE_`.
4. La clé doit disposer des scopes API appropriés et l'abonnement Yousign doit inclure l'option de signature API.
5. Dans Novacab, sélectionner le PDF final validé, saisir les nom/prénom et l'e-mail du signataire, puis définir les coordonnées du champ (page, X, Y en points). Vérifier le placement sur un PDF test avant tout envoi réel.

**Périmètre actuel / limites à connaître :** le PDF est sélectionné et transmis par l'utilisateur ; Novacab ne le génère pas automatiquement dans cette étape. Le niveau d'authentification par défaut est `no_otp` (signature électronique simple) et doit être adapté à la politique du cabinet et au niveau de signature requis. La synchronisation est déclenchée manuellement depuis le dossier ; aucun webhook Yousign n'est configuré. Le téléchargement automatique du PDF final et du dossier de preuve vers Supabase Storage reste une étape ultérieure. Tester en sandbox avant activation en production.

## V0.6.3 — archivage privé et notifications

1. Appliquer `supabase/migrations/20261110_pilotage_ldm_archive_notifications.sql` après la migration Yousign.
2. Vérifier que le bucket privé `ldm-signed-archives` a été créé et que le rôle `service_role` est disponible dans les Edge Functions (`SUPABASE_SERVICE_ROLE_KEY`). Ne jamais exposer cette clé au navigateur.
3. Redéployer `yousign-sync`. Lorsqu'une demande passe à `done`, la fonction télécharge `documents/download?version=completed` et `audit_trails/download?merge=true`, archive les deux fichiers sous `<portefeuille>/<mission>/` et met à jour les chemins d'archive.
4. Le téléchargement du dossier de preuve est soumis aux droits API Yousign et peut nécessiter une activation par le support. Tester cette permission dans le sandbox. Une erreur de téléchargement doit être traitée avant mise en production.
5. La migration crée aussi une notification interne à chaque passage à `signed`. Les notifications sont accessibles aux membres du portefeuille via la table `ldm_notifications`.

Les fichiers sont privés. Ne pas créer de policy publique ni de lien permanent. Pour permettre leur consultation dans l'interface, générer des URL signées de courte durée depuis une fonction serveur ou un client authentifié autorisé.

> V0.6.4 : les fonctions `yousign-create` et `yousign-sync` déclarent désormais leurs en-têtes CORS directement dans `index.ts`, afin de pouvoir être déployées individuellement depuis le Dashboard Supabase sans dépendance au dossier `_shared`.


## V0.6.7 — devis, factures et identité multi-sociétés

Après les migrations de base et d'encaissements, appliquer `supabase/migrations/20261117_pilotage_facturation_core.sql (si elle n’est pas déjà appliquée), puis 20261119_pilotage_commercial_multi_company.sql`.

- Le rattachement société s'appuie sur `team.portefeuille_id`.
- Le bucket `pilotage-company-logos` est privé ; les policies de stockage vérifient le portefeuille présent dans le premier segment du chemin.
- L'éditeur commercial utilise `pilotage_quotes`, `pilotage_invoices`, `pilotage_company_identity` et `pilotage_billing_settings`.
- Les numéros sont attribués par trigger transactionnel au passage en statut émis.
- Les documents émis sont verrouillés en base pour les champs de contenu et d'identité. Pour corriger une facture, créer un avoir/document correctif, ne pas modifier le document source.
- Les aperçus A4 s'exportent via la boîte d'impression du navigateur (« Enregistrer au format PDF »).

Avant production, tester dans un projet Supabase de recette avec deux portefeuilles et deux comptes actifs : lecture/écriture identité, chargement des prospects, devis, émission, accès au logo privé et impossibilité de lecture croisée. Vérifier aussi les sauts de page PDF sur les navigateurs cibles.


## V0.6.36 — suivi du cycle de vie des pièces LCB-FT

Après la migration initiale des diligences `20261124_pilotage_lcbft_diligences.sql`, appliquer `supabase/migrations/20261206_pilotage_lcbft_diligence_documents.sql`. Cette migration ajoute le statut des pièces justificatives et l'horodatage du contrôle. Vérifier en recette les transitions attendue → reçue → contrôlée/validée et le refus d'un statut reçu/validé sans document associé. Le journal de diligence existant conserve les instantanés.

## V0.6.37 — espace confidentiel LCB-FT
Appliquer `supabase/migrations/20261207_pilotage_lcbft_declarations_confidentielles.sql`. Tester les accès avec des comptes distincts : expert/associé habilité et collaborateur ordinaire. Le module reste absent des exports et du tableau de bord général. Le document de déclaration complet doit être conservé dans un coffre-fort externe sécurisé et référencé, pas copié dans la note de suivi Novacab.

## V0.6.38 — kit de recette sécurité LCB-FT
Aucune migration applicative supplémentaire n'est requise pour cette livraison documentaire. Exécuter la recette décrite dans `docs/RECETTE-SECURITE-LCBFT-0.6.38.md` sur un environnement Supabase de test. Les diagnostics SQL fournis sont en lecture seule et ne remplacent pas les tests API réalisés avec les sessions des comptes de test. Ne pas déclarer le module prêt pour la production tant que les tests ne sont pas passés et que les limites relatives à la journalisation des consultations et au coffre documentaire ne sont pas traitées.

## V0.6.39 — durcissement de l'espace confidentiel LCB-FT
Appliquer en environnement de recette `supabase/migrations/20261209_pilotage_lcbft_confidential_security_hardening.sql` après les migrations 20261207 et 20261208. Cette migration renforce les politiques de lecture/modification, durcit les fonctions privilégiées, retire notes et références de coffre des instantanés d'historique existants et active la journalisation des ouvertures depuis l'interface. Elle ne fournit pas un audit exhaustif des lectures REST directes et n'ajoute pas de chiffrement applicatif. Sauvegarder la base et exécuter la recette v0.6.39 avant toute production.
