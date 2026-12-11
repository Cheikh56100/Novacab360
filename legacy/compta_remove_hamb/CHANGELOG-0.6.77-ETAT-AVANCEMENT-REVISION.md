# Novacab Compta 0.6.77 — État d'avancement de la révision

## Objectif
Refonte du seul module **Révision comptable** autour d'un suivi mensuel clients × mois, avec contrôle à quatre yeux, commentaires historisés, validation par exercice et journal des actions.

## Modifications
- Remplacement de la liste des dossiers et de la fiche à quatre onglets par trois onglets au niveau de la page : État d'avancement, Validation et Journal.
- Tableau annuel des clients actifs avec mois, fraction validée / concernée, états colorés et hors période non cliquable.
- Filtres de recherche, collaborateur et état ; compteurs du mois courant.
- Détail mensuel avec les cinq catégories fixes : Achats, Ventes, Banque, Salaires et Autres.
- Cases Fait, Validé et N/A avec règle de validation à quatre yeux et cohérence des états.
- Commentaires append-only par client, année, mois et catégorie.
- Création automatique du dossier de révision lors de la première action ; mise en cours automatique au premier cochage ; réouverture automatique d'un dossier terminé lors d'une modification.
- Validation fondée sur les mois validés et la conclusion générale.
- Journal des changements d'état, commentaires, conclusion et transitions de statut.
- Chargement paginé Supabase par lots de 900 lignes pour ne pas dépendre de la limite de 1 000 lignes.
- Conservation des anciennes tables, de `accounting_reviews.cycles` et de `accounting_review_findings` ; aucune suppression ni migration destructive.
- Synchronisation des deux copies du dossier `revision/` ; la source réellement montée reste `src/revision/` car `src/main.jsx` importe `./revision/RevisionPage`.

## Fichiers modifiés
- `src/revision/RevisionPage.jsx`
- `src/revision/revisionLogic.js`
- `src/revision/revisionLogic.test.js`
- `src/revision/revision.css`
- `revision/RevisionPage.jsx` (copie synchronisée)
- `revision/revisionLogic.js` (copie synchronisée)
- `revision/revisionLogic.test.js` (copie synchronisée)
- `revision/revision.css` (copie synchronisée)
- `package.json`
- `package-lock.json`

## Fichier créé
- `supabase/migrations/20261127_novacab_revision_etat_avancement.sql`

## Déploiement
1. Sauvegarder la base Supabase.
2. Exécuter intégralement `supabase/migrations/20261127_novacab_revision_etat_avancement.sql` dans le SQL Editor Supabase.
3. Vérifier que les deux nouvelles tables sont présentes et que RLS est activé.
4. Déployer le front Novacab Compta 0.6.77.
5. Tester un client actif : premier cochage, validation, N/A, commentaire, retour sur le journal, validation de l'exercice et réouverture d'un dossier terminé.

## Hypothèses et limites connues
- Le collaborateur d'un client est lu prioritairement dans `clients.collaborateur_id`, avec repli sur les champs historiques `owner` et `collab` via le filtre TVA existant.
- La période d'exercice est déduite de `clients.date_cloture` par `defaultPeriod`. Les périodes spécifiques saisies dans une autre fonctionnalité ne sont pas consultées car le module ne reçoit pas de référentiel d'exercices dans ses props.
- Le rattachement des nouvelles lignes utilise `clients.portefeuille_id`, avec repli sur `member.portefeuille_id`.
- Le droit de cocher Validé reprend la règle existante `canValidate` et les rôles de direction existants.
- Les anciennes données `cycles` et `accounting_review_findings` restent en base, mais ne sont plus utilisées par cette interface ni par le nouveau verrou de validation.
- Les tests Node passent ; le build Vite n'a pas pu être exécuté dans cet environnement car la dépendance locale `vite` n'est pas installée. Aucune connexion à la base Supabase réelle n'était disponible pour tester les policies et les écritures en conditions réelles.
