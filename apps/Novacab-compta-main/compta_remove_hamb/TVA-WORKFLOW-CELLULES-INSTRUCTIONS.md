# TVA & Fiscalité — workflow par cellule

## Changements
- Un clic sur une cellule vide ou en retard crée/initialise la déclaration au statut **Fait** sans ouvrir le formulaire de déclaration.
- Un clic sur **Fait** ouvre le choix **Contrôlé et validé** / **Contrôlé non validé**.
- **Contrôlé non validé** ouvre un panneau de saisie de la remarque ; un nouveau clic sur la cellule permet de relire cette remarque.
- **Contrôlé et validé** devient **Validé** au clic suivant, qui enregistre la date de transmission.
- Les dates de retard sont calculées automatiquement à partir de l'échéance.
- CA3 mensuelle : échéance en M+1 ; CA3 trimestrielle : seules les fins de trimestre sont affichées.
- CA12 : seule la cellule de mai est active, avec échéance en mai N+1.
- Les notifications ciblent le chef de mission à l'étape Fait, puis le collaborateur responsable à l'étape du contrôle.
- Les transitions sont ajoutées à `tax_declaration_events`.

## Mise en service
1. Exécuter dans Supabase SQL Editor le fichier `supabase/migrations/20261124_novacab_tva_workflow_cells.sql`.
2. Déployer la nouvelle version de Novacab Compta.
3. Ouvrir TVA & Fiscalité et tester une cellule CA3 et une cellule CA12.

Le bouton global « Nouvelle obligation » reste disponible pour les autres déclarations et pour la saisie manuelle détaillée. Le clic sur une cellule de la grille TVA ne l'ouvre plus.
