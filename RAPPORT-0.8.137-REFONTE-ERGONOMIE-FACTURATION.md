# NOVACAB Facturation 0.8.137 — Audit et amélioration ergonomique

## Périmètre audité
- `DashboardPage.jsx` et ses feuilles de style
- `BillingPage.jsx` : listes devis/factures, filtres, statuts et actions
- `CollectionsPage.jsx` : vue d'ensemble, factures ouvertes, rapprochements et saisie des règlements
- Styles partagés de l'expérience Facturation

## Constats
- La liste des factures présentait les informations essentielles dans un tableau assez uniforme ; la référence n'était pas clairement identifiable comme lien d'ouverture et les statuts n'avaient pas de code couleur homogène.
- Les actions de ligne étaient peu hiérarchisées et regroupées en boutons textuels.
- La vue d'ensemble des encaissements montrait les rapprochements et derniers règlements, mais pas de liste opérationnelle des factures restant à encaisser.
- Le tableau de bord possédait déjà ses KPI et graphiques, mais les cartes manquaient de repères visuels et de hiérarchie.

## Modifications 0.8.137
### Factures
- Numéro/référence rendu cliquable pour ouvrir la fiche du document.
- Client mis en évidence, date au format français et montant TTC renforcé.
- Statuts présentés avec badges colorés cohérents : brouillon, émise, envoyée, partiellement payée, payée, en retard, annulée et avoir.
- Les changements de statut restent possibles via le sélecteur existant.
- Actions de ligne séparées : ouvrir, consulter le PDF original lorsqu'il est archivé, créer un avoir.

### Encaissements
- Ajout d'une liste « Factures à encaisser » dans la vue d'ensemble.
- Affichage du numéro, client, échéance, montant initial, reste dû et statut.
- Action « Encaisser » qui ouvre la saisie avec le client, la facture et le solde restant préremplis.
- Les contrôles existants de montant et de compte bancaire restent inchangés.

### Tableau de bord
- Cartes KPI renforcées avec repères de couleur fonctionnels, meilleure hiérarchie et lisibilité des montants.
- Les calculs et sources de données existants sont conservés.

## Sécurité et données
- Aucune migration Supabase nécessaire.
- Aucune donnée de production modifiée.
- Aucun changement des règles RLS ou des RPC d'encaissement.
- Le PDF original reste accessible uniquement s'il est déjà archivé ; cette version ne prétend pas automatiser encore l'archivage des anciennes factures.

## Vérifications
- `npm run test:facturation` : 46 tests réussis, 0 échec.
- Transpilation TypeScript/JSX : `BillingPage.jsx`, `CollectionsPage.jsx`, `DashboardPage.jsx` valides.
- Build Vite non exécuté : les dépendances du workspace ne sont pas installées dans l'environnement (`vite` absent précédemment). Le ZIP doit donc être testé avec l'installation locale du projet avant déploiement.
