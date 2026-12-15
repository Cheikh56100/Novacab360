# Évolution 0.6.88 — Refonte du suivi des dépôts de bilans

## Objectif
Transformer le suivi en outil de pilotage du portefeuille Novacab : une ligne par dossier, trois responsables identifiés (expert, CDM, collaborateur principal unique), les trois derniers exercices visibles et l'historique complet des exercices non sortis.

## Vues
1. Vue générale : dossiers, dossiers avec au moins un bilan marqué NON, nombre total de bilans NON, retards historiques, affectations manquantes et statuts à confirmer.
2. Tous les dossiers : tableau compact avec dossier/client, expert, CDM, collaborateur unique, statuts des trois derniers exercices, mensualisation, honoraires bilan + AG HT/TTC et paie HT/TTC.
3. Retards historiques : une ligne par exercice marqué NON, sans limite d'ancienneté.
4. Charge collaborateurs : dossiers affectés, dossiers avec au moins un bilan NON, bilans NON et retards antérieurs aux trois derniers exercices.

## Règles de gestion
- Un dossier est compté une seule fois dans la charge de son collaborateur principal.
- Chaque exercice marqué NON compte comme un bilan restant à sortir.
- Les statuts absents sont affichés « À renseigner » et ne sont pas assimilés à NON.
- Un bilan ancien marqué NON reste visible jusqu'à son passage à OUI ; son historique est conservé.
- Les collaborateurs consultent ; les administrateurs importent, créent et modifient.
- Les imports suivants ignorent les lignes déjà présentes pour préserver les modifications manuelles.
- Les deux anciennes colonnes COLLAB FR / COLLAB TG sont conservées en source. Si elles contiennent deux personnes distinctes, aucun choix automatique n'est fait : le dossier apparaît « À affecter » avec les candidats proposés.
- Les champs absents du classeur (expert, honoraires paie annuels) sont créés mais restent à compléter.

## Données source
Classeur : `TABLEAU DES BILANS AXE-EXPERTS V2 (1).xlsx`, onglet `Liste des bilans`.
405 lignes de dossiers sont présentes dans le fichier de reprise fourni. Le classeur ne fournit pas d'affectation expert ni les honoraires annuels de paie. Les formules en erreur ou valeurs indisponibles ne sont pas recalculées.

## Base de données
Migration : `supabase/migrations/20261117200800_pilotage_suivi_depots_bilans_refonte.sql`.
- `pilotage_depots_bilans` : référentiel des dossiers et honoraires.
- `pilotage_depots_bilans_exercices` : statut de sortie, date de sortie, TDFC et AG par exercice.
- `portefeuille_id` est aligné sur le type texte de `public.team.portefeuille_id`.
- RLS : lecture aux membres actifs de leur portefeuille ; écriture réservée aux administrateurs.

## Limites de reprise
Le classeur source ne contient pas une matrice complète OUI/NON par exercice. Seuls les états explicitement reconnus dans les champs de progression/retard sont repris ; le reste est laissé à « À renseigner » afin de ne pas créer de faux retards ni de fausses sorties.
