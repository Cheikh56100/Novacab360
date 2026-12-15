# NOVACAB AUTO-SAISIE AI — état du lot d’intégration

> Historique du lot 1. Pour le moteur, les décisions et les limites à jour, voir [NOVACAB-AUTO-SAISIE-LOT2.md](NOVACAB-AUTO-SAISIE-LOT2.md). La règle 472 de la copie initiale a été remplacée au lot 2 par le maintien des chèques/remises en attente sans compte cible proposé.

## Base de code retenue

Le dépôt Git actif est `NOVATEC/Novacab360` (HEAD observé : `cbadbe5`). Il contient l’application Novacab Process, ses fonctions Supabase, ses migrations et les tests MyUnisoft, mais ne contenait pas le répertoire AUTO-SAISIE. L’extension existait dans la copie `NOVACAB-360-v0.8.18`. Le lot a intégré cette extension existante dans `extensions/auto-saisie` sans recopier l’application autonome `NOVACAB_AUTO`, dont l’interface de moteur est illustrative et dont la fonction `auto-saisie` n’effectue qu’un statut `pending_ai_extraction`.

## État fonctionnel

- **Lecture MyUnisoft :** extension MV3 déclenchée par l’utilisateur, limitée à `https://app.myunisoft.fr`, qui lit les tableaux visibles ou tente une lecture géométrique lorsque les en-têtes ne sont pas exposés.
- **Portefeuille :** extraction des dossiers et du compteur de flux en attente ; verrouillage local sur un nom de dossier exact, avec contrôle d’onglet actif lorsque plusieurs dossiers sont ouverts.
- **Préqualification :** règles déterministes locales par dossier, protection du compte 512, détection des comptes 471 et règle spéciale chèques/remises de chèques vers le compte d’attente 472 selon la convention décrite dans la version source. Ce moteur n’est pas un LLM et ne déduit pas un compte à partir d’un mot-clé isolé.
- **Apprentissage :** l’action de mémorisation est locale et explicite. Elle demande désormais une attestation que l’imputation vient d’une écriture déjà contrôlée et validée ; les événements de règle sont conservés dans un journal local borné à 500 entrées. Les règles importées sans la marque `human_confirmed` ne sont pas proposées.
- **Sécurité d’interface :** aucune interaction de saisie, sélection de compte, sauvegarde ou validation n’est implémentée. L’inspection du formulaire est en lecture seule. La contrepartie verrouillée observée dans MyUnisoft ne doit pas être pilotée.
- **Périmètre :** l’analyse de lignes n’est autorisée que sur la file « flux bancaires en attente ». Le portefeuille peut être lu, mais ses lignes ne sont pas analysées. Les pages inconnues, de saisie, de lettrage, autres flux et réponses sont bloquées.
- **Partage Supabase :** non implémenté pour les règles d’AUTO-SAISIE. Le connecteur MyUnisoft existant de Novacab Process est une intégration serveur séparée, avec identifiants chiffrés, accès portefeuille et staging de prévisualisation. Ses migrations ne sont pas appliquées par ce lot.

## Changements de ce lot

1. Intégration de l’extension AUTO-SAISIE préexistante dans le dépôt actif.
2. Ajout de `npm run test:auto-saisie` et inclusion de cette suite dans `test:all`.
3. Resserrement des règles : seules les correspondances exactes et explicitement confirmées par un humain peuvent produire une suggestion ; les sous-chaînes ne suffisent plus.
4. Ajout d’un score explicite (0,96) et d’une provenance déterministe pour ces seules règles exactes. Ce score ne constitue pas un seuil d’autorisation d’écriture ; toute proposition reste à valider par un collaborateur.
5. Attestation avant apprentissage, journal d’événements local, et interdiction de mémoriser une règle à partir des cas protégés/chèques en attente.
6. Filtrage fail-closed des types de pages hors périmètre.

## Limites et prochaine séquence

Le pilote ne modifie pas les écritures MyUnisoft et n’est donc pas encore un agent de saisie intégré de bout en bout. La lecture géométrique peut confondre des colonnes ; les commentaires détaillés, pièces justificatives, regroupements de lignes et identifiants stables de transactions ne sont pas encore normalisés en un objet de flux vérifié. Le seuil de montant, les limites de confiance configurables, les règles par activité et le détecteur d’anomalies doivent être formalisés avant toute automatisation de préparation dans l’éditeur.

La séquence suivante doit :

1. Construire un modèle de transaction qui associe les jambes comptables uniquement sur des identifiants observés stables et bloque les paires ambiguës.
2. Compléter le driver en lecture seule par des adaptateurs testés sur des captures DOM anonymisées, en exposant commentaires, pièces et contreparties.
3. Ajouter une file locale de propositions avec règles, preuves, anomalies, confiance, plafonds de montant et motifs de blocage.
4. Concevoir le partage cabinet/client dans une fonction serveur Novacab Process authentifiée, avec contrôle du portefeuille, politiques RLS et historique immuable ; produire une migration de développement séparée, sans l’appliquer en production.
5. Ne développer une préparation dans l’éditeur MyUnisoft qu’après un protocole de tests de non-régression et un mécanisme de retour/annulation démontré. Les boutons d’enregistrement et de validation restent exclusivement humains.

## Vérifications exécutées

- Suite extension avant changement : 20 tests réussis.
- Suite extension après changement : **24 tests réussis**, avec `node --test extensions/auto-saisie/tests/*.test.js` depuis la racine du dépôt. Les vérifications `node --check` sur les trois scripts et `git diff --check` passent.
- Tests MyUnisoft Novacab Process : **10 tests réussis** lorsqu’ils sont lancés depuis `apps/process` (les tests construisent leurs chemins relatifs à ce répertoire).
- Suite complète Novacab Process : 672 tests passent et 31 échouent à l’initialisation, car les imports workspace `@novacab/*` ne sont pas résolus (`ERR_MODULE_NOT_FOUND`) dans l’environnement disponible. Le lancement `npm` PowerShell est bloqué par `AuthorizationManager`; aucun `npm install`, build, déploiement ou migration n’a été exécuté.
