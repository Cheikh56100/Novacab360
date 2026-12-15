# NOVACAB AUTO-SAISIE AI 0.4.0

Extension Chrome / Edge de lecture, préqualification et supervision comptable pour MyUnisoft. Le moteur ne remplit aucun champ et ne valide aucune écriture.

## Fonctionnement

- Lecture à la demande du portefeuille ou des flux bancaires en attente, après verrouillage sur un dossier exact.
- Association des deux jambes comptables, contrôles d’équilibre, détection des doublons et blocage des paires ambiguës.
- Extraction des commentaires et métadonnées visibles ; les commentaires d’origine inconnue bloquent toute proposition.
- Profil client JSON contrôlé : plan de comptes, seuil de confiance, seuil de montant sensible et règles versionnées.
- Classification explicable des achats, frais, cotisations sociales, impôts, virements, chèques, remises, espèces et cas inconnus.
- Les règles client, secteur et cabinet doivent provenir d’une validation humaine documentée. Le code NAF seul n’établit pas l’activité réelle.
- Interface de supervision en simulation sur jeux fictifs, sans accès réseau ni MyUnisoft.

## Installation

1. Décompresser l’archive `NOVACAB-AUTO-SAISIE-0.4.0.zip`.
2. Ouvrir `chrome://extensions` ou `edge://extensions` et activer le mode développeur.
3. Choisir « Charger l’extension non empaquetée » et sélectionner le dossier `auto-saisie` décompressé.
4. Pour essayer l’interface sans connexion comptable, cliquer sur « Ouvrir la supervision en simulation fictive ».
5. En mode lecture réelle, ouvrir le portefeuille ou la file « Flux bancaires en attente », verrouiller le dossier pilote, puis lancer l’analyse.

Le modèle de profil `examples/client-profile.example.json` est entièrement fictif. Il sert à documenter le format et ne doit pas être importé dans un dossier réel.

## Profil comptable

Après l’analyse et le verrouillage du dossier, utiliser « Importer le profil comptable JSON du dossier ». Le profil doit avoir le même nom normalisé que le dossier actif, un plan comptable avec un compte 512 actif, les seuils explicitement définis et des règles confirmées associées à des preuves de validation. Les données sont stockées dans `chrome.storage.local` sur ce poste ; aucun partage Supabase n’est actif.

## Décisions et apprentissage

Les chèques, remises de chèques et versements espèces incomplets restent en attente humaine par défaut ; le moteur ne leur attribue pas automatiquement un compte 472. Une règle de frais ou de fournisseur ne suffit pas à elle seule : le compte proposé doit exister au plan du dossier, le flux être équilibré et non ambigu, le seuil de confiance atteint et le montant rester sous la limite sensible.

La fonction d’apprentissage versionnée exige l’identifiant d’un événement de validation humaine, l’auteur, la date et la raison. Le popup ne peut pas apprendre une proposition. Le branchement à un événement serveur authentifié reste à réaliser avant toute utilisation d’apprentissage partagé.

## Tests

Depuis la racine du monorepo :

```bash
node --test extensions/auto-saisie/tests/*.test.js
```

La suite couvre les appariements, doublons, équilibres, montants, dates, catégories, commentaires, règles versionnées, seuils et scénarios fictifs.

## Périmètre et limites

Lettrage, autres flux, réponses, pages de saisie et pages inconnues sont hors périmètre. Les sélecteurs d’écriture MyUnisoft ne sont pas certifiés ; aucune interaction de sélection, sauvegarde ou validation n’est présente. Si l’identifiant source du flux ou les commentaires/pièces ne sont pas clairement accessibles dans le DOM, la confiance baisse ou l’opération est bloquée. Voir `docs/LOT2-DECISIONS.md` pour les décisions, cas de blocage et travaux restants.

