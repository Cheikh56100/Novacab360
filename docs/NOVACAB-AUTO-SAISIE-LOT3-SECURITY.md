# NOVACAB AUTO-SAISIE AI — Lot 3 : revue sécurité

## Protections dans le code livré

- Aucun chemin d'écriture dans MyUnisoft ni mécanisme de sélection automatique de compte n'est ajouté.
- La migration révoque les droits directs de lecture/écriture des rôles `anon` et `authenticated`, puis n'accorde aux utilisateurs connectés que `SELECT`; les écritures passent par RPC avec authentification, vérification de portefeuille/dossier et contrôles métier.
- Les profils sont enregistrés par versions avec version attendue et clé idempotente. Les corrections le sont aussi; les doubles appels ne créent pas de doublon.
- Le collaborateur doit avoir accès au dossier. Les secteurs nécessitent une activité vérifiée, une date et des preuves : le code NAF seul n'est pas suffisant.
- Une promotion vers le cabinet ou un secteur exige une seconde personne habilitée, différente de l'auteur. Les décisions sont journalisées.
- Le compte bancaire 512 est rejeté comme suggestion/compte confirmé par les validations SQL. Le seuil de confiance minimal et le montant sensible sont obligatoires dans un profil.
- L'IA est désactivée par défaut, ne peut pas renvoyer de compte comptable, ne peut pas modifier de règle et est derrière les contrôles déterministes. Le résultat est supprimé si la trace d'audit échoue.
- Entrées textuelles utilisateur traitées comme données non fiables; fournisseur HTTPS uniquement, délai d'attente et clé API côté serveur.

## Vérifications et limites

- La migration n'a pas été appliquée à une base; les tests SQL sont statiques et ne remplacent pas un test RLS sur Supabase local/dev.
- Les limites de débit IA sont un garde-fou best-effort (journal horaire); un quota atomique serveur devra être ajouté avant un usage à grande échelle.
- Les paramètres `AUTO_SAISIE_AI_EXTERNAL_PROCESSING_APPROVED` et le choix de fournisseur nécessitent une décision de confidentialité et un accord de traitement avant configuration.
- Les rôles UI et `process_is_admin` doivent être alignés pendant le déploiement de développement; les contrôles serveur restent l'autorité.
- Le tableau admin affiche les données accessibles via RLS. Les profils clients sont visibles uniquement aux personnes ayant le droit du dossier; les règles de portée cabinet/secteur sont visibles aux membres actifs du portefeuille.
- Aucun test de pénétration, test avec identité réelle, test de fournisseur externe ou migration de production n'a été réalisé.
- Le helper de retour humain n'est pas raccordé à un flux de confirmation en production; la persistance collaborative reste préparée, pas opérationnelle tant que cette source d'événement n'est pas intégrée et testée.

## Contrôles de test à exécuter sur Supabase de développement

1. Vérifier qu'un utilisateur non authentifié et un membre d'un autre portefeuille ne peuvent ni lire, ni appeler les RPC sur les objets ciblés.
2. Vérifier qu'un collaborateur affecté peut lire le profil du dossier et enregistrer un retour, mais ne peut pas promouvoir une règle cabinet/secteur.
3. Vérifier qu'un responsable distinct peut approuver une demande et que l'auteur ne le peut pas.
4. Envoyer simultanément deux modifications avec la même version attendue; une seule doit réussir, l'autre reçoit `40001`.
5. Répéter une requête avec la même clé idempotente; un seul événement doit être présent.
6. Couper réseau/ fournisseur IA et vérifier que le moteur déterministe n'est pas changé et qu'aucune sortie non auditée n'est rendue.
