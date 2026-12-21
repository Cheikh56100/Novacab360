# Entrée en mission — Lot 2 : socle de signature Yousign

## Réalisé
- Ajout non destructif des métadonnées Yousign sur `pilotage_engagement_letters` : fournisseur, état, identifiants de demande/document/signataire, chemin d'archive, dates et erreur éventuelle.
- Ajout de `pilotage_engagement_signature_events` pour conserver les événements du fournisseur, avec déduplication par `(provider, provider_event_id)`.
- RLS de lecture des événements limitée au cabinet de l'utilisateur actif ou au super-administrateur. Aucun droit d'écriture direct n'est accordé aux utilisateurs ; les événements sont destinés à être écrits par le traitement serveur/webhook.
- Le panneau commun de lettres de mission charge maintenant ces métadonnées et affiche l'état Yousign lorsqu'une lettre utilise ce fournisseur.
- Les lettres historiques restent en `manual` / `not_started` et conservent leurs dates et leur historique existants.

## Contrat API Yousign vérifié
Base sandbox : `https://api-sandbox.yousign.app/v3` ; production : `https://api.yousign.app/v3`.
Séquence : créer `POST /signature_requests`, téléverser le PDF `POST /signature_requests/{id}/documents`, créer le signataire `POST /signature_requests/{id}/signers`, ajouter un champ de signature au document, puis activer `POST /signature_requests/{id}/activate`.

## Bloquant avant l'envoi réel
Le module actuel de lettres de mission est un outil de suivi et ne produit pas encore un PDF final de lettre de mission ni ne stocke un PDF signé prêt à transmettre. L'envoi Yousign ne doit donc pas être activé tant que le PDF source, le positionnement fiable du champ de signature et le destinataire signataire n'ont pas été fournis/générés. Le serveur devra aussi disposer des secrets `YOUSIGN_API_KEY`, `YOUSIGN_BASE_URL` et `YOUSIGN_WEBHOOK_SECRET` dans Supabase Edge Functions ; aucune clé n'est placée dans le navigateur.

## Étape suivante
Construire le générateur PDF de lettre de mission à partir des données prospect/devis, définir les ancres de signature dans le document, puis ajouter les Edge Functions d'envoi et de webhook avec vérification cryptographique, idempotence et archivage du PDF signé et de la preuve.
