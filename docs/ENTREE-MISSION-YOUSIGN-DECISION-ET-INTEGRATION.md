# Entrée en mission — décision Yousign et contrat d'intégration

Date de décision : 19 décembre 2026  
Périmètre : devis, lettres de mission et signature électronique.

## Décision fonctionnelle

Yousign est le prestataire retenu pour l'envoi et le suivi des signatures électroniques des lettres de mission NOVACAB. La couche d'abstraction `SignatureProvider` reste utile pour isoler le fournisseur, mais Yousign est l'implémentation V1 à réaliser ; le mode manuel n'est plus le parcours nominal.

Le déclenchement reste une action explicite d'un utilisateur habilité après validation du document, des signataires et des contrôles LAB. Aucun envoi automatique sans confirmation humaine.

## Parcours cible

1. Générer la lettre de mission à partir du devis accepté et des données pivot de l'entité/mission.
2. Générer et archiver le PDF source immuable dans un stockage privé NOVACAB ; calculer son empreinte SHA-256.
3. Vérifier que le dossier LAB est validé ou qu'une dérogation autorisée, motivée, datée et attribuée à un valideur habilité est encore valable.
4. Présenter un récapitulatif des signataires (dirigeants/signataires habilités) : identité, e-mail, téléphone si authentification SMS retenue, ordre de signature et niveau de signature. L'utilisateur confirme l'envoi.
5. Depuis une fonction serveur Supabase, créer la Signature Request Yousign en `draft`, téléverser le PDF en `signable_document`, créer les signataires et leurs champs de signature, puis activer la demande (`delivery_mode=email`).
6. Persister les identifiants fournisseur, le statut, les horodatages, les signataires et l'empreinte du PDF. Ne jamais exposer la clé API Yousign au navigateur.
7. Recevoir les webhooks Yousign sur une fonction dédiée, vérifier leur authenticité selon le mécanisme officiel documenté pour l'environnement/compte, dédupliquer les événements et mettre à jour le suivi de façon idempotente.
8. À la fin (`done`), récupérer le document signé et l'audit trail, vérifier les ressources et empreintes disponibles, les archiver dans le stockage privé NOVACAB et rattacher les preuves à la mission. Les événements de refus, expiration, annulation et échec sont également historisés.

## API Yousign v3 — endpoints à intégrer

Base URL sandbox : `https://api-sandbox.yousign.app/v3`  
Base URL production : `https://api.yousign.app/v3`

- `POST /signature_requests` : créer la demande (`draft`, fuseau `Europe/Paris`, audit trail `fr`, notification e-mail).
- `POST /signature_requests/{id}/documents` : téléverser le PDF en multipart/form-data, `nature=signable_document`.
- `POST /signature_requests/{id}/signers` : ajouter chaque signataire avec son niveau de signature et au moins un champ `signature` positionné sur le document (ou smart anchors si le gabarit PDF les prend en charge).
- `POST /signature_requests/{id}/activate` : envoyer réellement les notifications et faire passer la demande en cours.
- Webhooks : suivre au minimum activation, achèvement, refus/déclin, expiration et annulation ; dédupliquer par `event_id`.
- À l'achèvement : récupérer le document signé et l'audit trail depuis les endpoints de téléchargement documentés par Yousign.

Les champs de signature doivent être positionnés à partir du gabarit PDF réel (ou d'ancres vérifiées), jamais avec des coordonnées arbitraires. La demande ne doit être activée que si elle contient au moins un document, un signataire et un champ de signature.

## Sécurité et configuration

- Secrets uniquement dans Supabase Edge Function Secrets : `YOUSIGN_API_KEY`, `YOUSIGN_ENV` (`sandbox` par défaut), et secret(s) de vérification webhook selon la configuration Yousign. Aucun secret dans Vite, `import.meta.env` public, le dépôt Git ou le navigateur.
- Le navigateur appelle uniquement une Edge Function authentifiée par le JWT utilisateur.
- La fonction vérifie le membre actif, le rôle autorisé, le portefeuille/cabinet, l'accès à la mission et le droit d'émettre une LM. Ne jamais faire confiance à un `portefeuille_id`, `prospect_id`, `client_id` ou rôle transmis sans vérification serveur.
- RLS obligatoire sur les demandes, destinataires, événements et documents, avec isolation par `portefeuille_id` et les mêmes règles d'accès que la mission source.
- Les webhooks ne sont pas authentifiés par la session utilisateur : endpoint séparé, vérification cryptographique conforme à la documentation actuelle Yousign, comparaison en temps constant, déduplication et journalisation sans stocker de données excessives.
- Journal d'audit NOVACAB immuable : acteur, mission, action, avant/après, horodatage, identifiant Yousign, empreinte du PDF et références d'archivage.
- Les erreurs API, limites de débit et indisponibilités ne doivent jamais faire apparaître une LM comme envoyée ou signée si Yousign ne l'a pas confirmé.

## Statuts NOVACAB à normaliser

`draft` → `ready_to_send` → `sent` → `opened` → `partially_signed` → `signed`

États terminaux/alternatifs : `declined`, `expired`, `canceled`, `error`.

La correspondance avec les statuts Yousign bruts est conservée séparément pour audit et compatibilité.

## Tests et critères de recette

- Sandbox : créer une demande, téléverser un PDF de test, ajouter un ou plusieurs signataires, activer, recevoir les webhooks et simuler signature/refus/expiration.
- Vérifier que le PDF source reste inchangé et que le PDF signé + audit trail sont archivés et reliés à la bonne mission.
- Vérifier qu'un utilisateur d'un autre cabinet ne peut ni lire, ni envoyer, ni modifier la demande.
- Vérifier qu'un collaborateur non habilité ne peut pas déclencher l'envoi.
- Vérifier que la LM est bloquée si LAB n'est ni validé ni couvert par une dérogation valable.
- Vérifier les retries et doublons webhook sans double changement d'état ni double notification.
- Production seulement après recette sandbox, configuration du plan/add-on Yousign et ajout des secrets de production par un administrateur autorisé.

## Dépendances humaines indispensables avant un envoi réel

Le cabinet doit disposer d'un compte Yousign avec accès API v3 et add-on/plan de signature adapté, puis fournir/configurer la clé API de sandbox et les paramètres de workspace (et, après recette, les secrets de production). Ces secrets sont saisis dans Supabase, jamais communiqués dans une conversation ni ajoutés au code source.

## État de réalisation

Cette note fixe la décision et le contrat cible. Elle ne constitue pas une preuve d'intégration technique : aucun envoi Yousign n'est déclaré opérationnel tant que les fonctions serveur, le schéma/RLS, les webhooks, l'archivage et les tests sandbox ne sont pas implémentés et vérifiés.
