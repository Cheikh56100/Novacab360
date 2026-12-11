# Suivi AGO — Version 0.4.8 (sans API)

Extension Chrome / Edge Manifest V3 destinée à préparer et effectuer des recherches de documents liés aux assemblées générales et aux comptes annuels sur les interfaces web d'Infogreffe et DATA INPI.

## Changement majeur depuis 0.1.0

Cette version ne fait **aucun appel API** et ne contient aucun jeton, SIRET destinataire ou configuration API. Elle utilise la navigation du navigateur :
- ouverture de la recherche avancée Infogreffe ;
- ouverture de DATA INPI ;
- saisie du SIREN dans le champ de recherche détecté sur la page ;
- lecture du texte et des liens visibles dans le DOM ;
- conservation locale des extraits et des liens repérés.

Le code ne fait aucun `fetch`/XHR vers les sites et ne contourne ni authentification, ni CAPTCHA, ni paiement, ni restriction d'accès.

## Installation

1. Décompresser `Suivi-AGO-0.3.0.zip`.
2. Ouvrir `chrome://extensions` ou `edge://extensions`.
3. Activer le mode développeur.
4. Cliquer sur « Charger l'extension non empaquetée » et sélectionner le dossier `suivi-ago`.
5. Ouvrir les sites Infogreffe et DATA INPI dans le navigateur et se connecter manuellement si nécessaire.
6. Ouvrir le volet Suivi AGO, importer le portefeuille CSV puis lancer une campagne.

## Sites consultés

- Infogreffe : https://www.infogreffe.fr/recherche-entreprise-dirigeant/recherche-avancee
- DATA INPI : https://data.inpi.fr/

Les interfaces peuvent évoluer. Les champs sont détectés à partir de leurs libellés, placeholders et attributs HTML ; une adaptation du script `content.js` peut être nécessaire si les sites modifient leurs formulaires.

## Interprétation des résultats

Les statuts sont volontairement prudents :
- « Candidat documentaire détecté » signifie que le texte visible contient des termes relatifs aux actes ou comptes et que le SIREN est repéré dans la page.
- « Entreprise repérée — documents à examiner » signifie que le SIREN apparaît mais qu'aucun document candidat n'a été isolé.
- « Connexion requise » ou « CAPTCHA » indique qu'une intervention humaine est nécessaire.
- « Correspondance non confirmée » ne signifie pas que le dépôt est absent.

La version 0.2.0 ne certifie pas automatiquement le dépôt, ne télécharge pas systématiquement les PDF et ne déduit pas qu'un PV intégral devait être publié. Il faut ouvrir les pages et documents associés, confirmer le SIREN, la nature du document et l'exercice concerné.

## Données locales

Les sociétés, résultats, extraits, liens et historiques sont conservés dans `chrome.storage.local` sur le profil du navigateur. Utiliser « Sauvegarde JSON » régulièrement. Les données ne sont pas envoyées à un serveur tiers.

## Import

CSV UTF-8 avec colonnes reconnues : `siren`, `denomination` ou `nom`, `forme_juridique`, `date_cloture`, `collaborateur`. Séparateur virgule ou point-virgule. Excel : enregistrer le classeur au format CSV UTF-8.

## Limites connues

- Les pages peuvent exiger une connexion DATA INPI ou Infogreffe.
- Certains documents Infogreffe peuvent être payants ; l'extension ne les achète pas.
- Les documents associés sur DATA INPI nécessitent un compte utilisateur pour accéder aux fichiers.
- La navigation automatique peut être perturbée par les bandeaux cookies, les CAPTCHA, les modales ou les évolutions du site.
- L'import XLSX natif, la synchronisation Novacab, l'analyse approfondie des PDF et la confirmation manuelle structurée des dépôts restent à développer.

## Sources officielles utiles

- Infogreffe — recherche par SIREN et accès aux documents : https://support.infogreffe.fr/hc/fr/articles/18359604408220-Comment-commander-les-documents-officiels-d-une-entreprise-qui-m-int%C3%A9resse
- DATA INPI — base entreprises : https://www.inpi.fr/ressources/propriete-intellectuelle/rechercher-une-entreprise-base-entreprises
- DATA INPI — FAQ documents associés : https://data.inpi.fr/faq


## Version 0.3.0 — reprise après intervention manuelle

- Si une page signale une connexion ou un CAPTCHA, la campagne se met en pause au lieu de passer immédiatement à l'autre source.
- L'utilisateur peut terminer la connexion ou la vérification lui-même dans l'onglet du site, puis cliquer sur « J'ai terminé — reprendre la lecture ».
- La recherche relit alors le DOM de la page courante.
- La dénomination et la forme juridique peuvent être préremplies uniquement lorsqu'elles sont visibles dans la page et rattachées à un SIREN repéré. Si la correspondance est incertaine, le champ reste inchangé.
- Le CAPTCHA n'est jamais contourné et les identifiants ne sont ni lus ni stockés.

Les formulaires et règles de détection restent à valider sur les interfaces réelles d'Infogreffe et DATA INPI. La présence d'un SIREN ou d'un mot-clé ne constitue pas une preuve de dépôt.


## Version 0.4.0 — parcours public Infogreffe

Le contrôle Infogreffe suit désormais le parcours demandé :
1. ouvrir la recherche avancée ;
2. saisir le SIREN et valider ;
3. sélectionner le résultat correspondant au SIREN exact ;
4. ouvrir la rubrique « Comptes annuels » ;
5. lire les lignes d'exercices et les informations de dépôt visibles.

Aucune connexion Infogreffe n'est présumée nécessaire. DATA INPI reste une source secondaire. La détection repose sur le texte et les liens effectivement rendus dans la page ; elle doit être validée sur des recherches réelles, car l'interface et ses sélecteurs peuvent évoluer. L'absence de ligne détectée ne permet pas, à elle seule, de conclure à l'absence de dépôt.


## Version 0.4.1 — procédure Infogreffe strictement séquencée

Pour Infogreffe, l'extension suit uniquement les étapes demandées :
1. Remplir le champ avec le SIREN.
2. Appuyer sur Entrée (aucun clic sur le bouton de recherche).
3. Attendre les résultats et sélectionner uniquement le résultat visible qui contient exactement le SIREN recherché.
4. Attendre l'ouverture de la fiche société.
5. Cliquer sur « Comptes annuels ».
6. Lire les exercices et informations affichés.

Si le résultat exact n'est pas détecté, l'extension n'essaie pas de cliquer sur un autre résultat. La détection doit être validée sur l'interface Infogreffe réelle.


## Version 0.4.2 — parcours calé sur les captures Infogreffe

1. Depuis la page d'accueil, privilégie la grande barre de recherche centrale.
2. Saisit le SIREN et déclenche uniquement la touche Entrée.
3. Dans les résultats, repère la carte qui contient le SIREN exact, puis clique sur le lien de dénomination dans cette carte.
4. Sur la fiche entreprise, clique sur le titre « Comptes annuels » de la tuile.
5. Dans le panneau Comptes annuels, lit l'exercice et le libellé de document.
6. « Certificat de non-dépôt » est classé « Non déposé ». Les documents annuels identifiables (bilan, compte de résultat, annexe) sont classés « Déposé » uniquement lorsqu'ils sont présentés comme documents disponibles. Les cas ambigus restent « À vérifier ».

Aucune API n'est utilisée. Les sélecteurs DOM sont génériques et doivent être validés sur le site réel ; le résultat « À vérifier » est conservé si le contenu ne permet pas une conclusion fiable.


## Version 0.4.3 — phase de test Infogreffe uniquement

DATA INPI est désactivé : aucune navigation, permission ou injection de script sur DATA INPI.
Chaque contrôle exécute uniquement le parcours Infogreffe : SIREN, Entrée, sélection du résultat portant le SIREN exact, ouverture de Comptes annuels, lecture du statut « Déposé » ou « Certificat de non-dépôt ». Les résultats ambigus restent « À vérifier ».


## Intégration NOVACAB 360

La sauvegarde JSON produite par l’extension (« suivi-ago-sauvegarde.json ») et l’export CSV du portefeuille peuvent être importés dans AGE / AGO de NOVACAB Process. Pour le CSV, les colonnes annuelles sont interprétées séparément : « Non listé » reste « À vérifier » et ne signifie pas « Non déposé ». Les résultats Infogreffe sont conservés comme **éléments de preuve à confirmer**, par dossier et exercice. L’import ne modifie jamais automatiquement `agoStatut`, `depose`, le workflow PV, la transmission du collaborateur ou la validation administrative. La validation métier reste dans NOVACAB et conserve le contrôle quatre yeux existant.
