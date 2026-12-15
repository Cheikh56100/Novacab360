# NOVACAB AUTO-SAISIE — LOT 2

## Décisions techniques

Le moteur est déterministe et local. Il ne consulte aucun LLM ni service externe. Le mode de simulation importe des fixtures JavaScript fictives ; il n’appelle pas MyUnisoft, Supabase ou un réseau. Les décisions destinées au direct sont toujours des propositions à contrôler, jamais des écritures appliquées.

### Reconnaissance d’un flux

`src/flow-engine.js` normalise les montants en centimes et regroupe les lignes sur un identifiant de flux partagé ou sur une identité composite (date, journal, pièce, libellé normalisé et montant). Il vérifie la date, le compte, les montants, la paire débit/crédit, l’équilibre, la présence d’une ligne 512 et d’une contrepartie unique. Un doublon exact, une paire absente, plusieurs contreparties, un champ illisible ou un déséquilibre bloque le flux. Un identifiant de ligne seul ne vaut pas identifiant de flux.

Les identités composites sans identifiant source partagé sont explicitement marquées `composite_unverified`. Elles plafonnent la confiance à 0,83, ce qui empêche une proposition par défaut (seuil de profil de 0,85 minimum).

### Lecture du contexte

Le lecteur DOM récupère les libellés, dates, pièces, débits/crédits et, lorsque les en-têtes MyUnisoft sont explicites, les commentaires d’import, les commentaires collaborateurs, les références et les pièces jointes visibles. Les colonnes de commentaire non qualifiées restent `unclassifiedComment` et bloquent la décision. Les métadonnées n’inventent pas le contenu d’un justificatif ; le fichier n’est ni ouvert ni téléchargé.

### Profil client et règles

`src/profile-engine.js` valide le plan de comptes, les seuils et les règles. La hiérarchie est client, secteur, cabinet. Une règle de secteur ne s’applique que si l’activité réelle est documentée avec une date et des éléments de preuve ; le code NAF reste un indice.

Un profil importé doit correspondre exactement au nom du dossier analysé, contenir un compte 512 actif, un plan comptable et les seuils explicites de confiance et de montant sensible. Toute règle `confirmed` exige un auteur, un horodatage, une raison et l’identifiant d’un événement de validation humaine ; le compte cible doit être actif dans le plan.

L’import local vérifie ces champs et la cohérence du dossier, mais ne peut pas authentifier seul l’événement référencé. Le profil doit être remis par un responsable autorisé et contrôlé. La connexion future à Supabase devra vérifier l’événement côté serveur avant de partager ou d’appliquer la règle.

`src/learning-store.js` crée des versions de règles client/secteur/cabinet et peut les persister localement. Sa fonction de persistance exige un vérificateur d’événement et un événement préexistant marqué `validated`. Aucun bouton du popup ne peut convertir une proposition en règle ; aucun connecteur MyUnisoft ne fournit encore cet événement vérifié dans ce lot.

### Décision

`src/decision-engine.js` classe frais bancaires, prélèvements sociaux, impôts, paiements fournisseurs/virements, chèques/remises, versements espèces et opérations inconnues. Ces catégories expliquent la nature probable ; elles ne suffisent jamais à autoriser un compte. Une proposition exige une règle confirmée exacte, un compte actif dans le plan, une identité de flux suffisante, un score supérieur au seuil client, et un montant sous le seuil sensible. Les chèques et remises, les versements espèces insuffisamment détaillés, les commentaires contradictoires, les pièces exigées mais absentes, les journaux non autorisés et les montants sensibles restent bloqués ou en attente humaine.

## Interface et parcours

1. Dans l’extension, verrouiller le nom exact du dossier pilote.
2. Ouvrir la file des flux bancaires en attente et lancer l’analyse de lecture.
3. Le panneau affiche les flux regroupés, les deux lignes, les comptes, les montants, l’équilibre, les références, les commentaires classés, les pièces visibles, les alertes, la confiance et l’action humaine attendue.
4. Importer un JSON de profil seulement après avoir analysé le dossier actif. Le profil est stocké dans `chrome.storage.local` sous la clé normalisée du dossier.
5. Cliquer sur « Ouvrir la supervision en simulation fictive » pour explorer des scénarios sans MyUnisoft.

Le bouton d’analyse ne saisit aucun champ. Aucun compte n’est sélectionné automatiquement. La validation comptable reste humaine.

## Jeux de données et essais

Les jeux `tests/fixtures/accounting-flows.js` couvrent achats fournisseurs, frais bancaires, prélèvements sociaux, impôts, virements, chèques, remises, espèces, opérations inconnues et commentaires contradictoires. Les tests ajoutent des cas de doublons, lignes manquantes, associations ambiguës, débit/crédit déséquilibrés, montants illisibles, dates impossibles, comptes absents du plan, seuil sensible et validation d’apprentissage absente.

Commande depuis la racine du dépôt :

```bash
node --test extensions/auto-saisie/tests/*.test.js
```

## Fonctionnalités opérationnelles dans ce lot

- Moteur pur testable de regroupement et de validation de paires.
- Extraction des éléments textuels disponibles et séparation des commentaires qualifiés/inconnus.
- Profils structurés et validation stricte de profils importés.
- Classification descriptive, règles confirmées versionnées, explications et score explicable.
- Blocage fail-closed des flux ambigus, déséquilibrés, dupliqués, insuffisamment documentés ou sensibles.
- Supervision par scénario fictif et présentation de toutes les preuves disponibles.
- Analyse live en lecture seule et affichage par flux dans le popup.

## Limites à traiter dans les lots suivants

- Les attributs source MyUnisoft permettant un identifiant de flux ne sont pas certifiés ; les identités composites sont donc souvent plafonnées sous le seuil de proposition.
- Les commentaires et justificatifs ne sont accessibles que s’ils apparaissent dans le DOM visible avec un en-tête identifiable. Les autres cas sont bloqués.
- La classification repose sur des expressions déterministes et des règles confirmées, pas sur un modèle IA statistique ; elle est explicable mais limitée.
- Le format de profil JSON est local et versionné, mais il n’existe pas encore d’interface cabinet de gestion des profils et comptes.
- La persistance des corrections est câblée à une interface de stockage locale, mais la production d’un événement d’approbation authentifié depuis Novacab 360/Supabase reste à intégrer. Elle ne doit pas accepter un événement auto-déclaré par une simple proposition.
- Les règles secteur/cabinet ne sont pas partagées entre postes ; aucune migration Supabase n’a été créée ou déployée.
- L’éditeur MyUnisoft demeure entièrement non piloté. Le mécanisme de sélection n’est pas certifié dans un environnement de test sûr.

## Installation et archive

L’archive `NOVACAB-AUTO-SAISIE-0.4.0.zip` contient le dossier d’extension complet. Décompresser, ouvrir `chrome://extensions` ou `edge://extensions`, activer le mode développeur puis charger le dossier `auto-saisie`. Le panneau de simulation est inclus et ne requiert aucun identifiant.

Le fichier `extensions/auto-saisie/examples/client-profile.example.json` est fictif : ne pas l’importer dans un dossier de production. Il documente le schéma attendu.
