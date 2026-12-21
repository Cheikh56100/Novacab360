# NOVACAB 360 — Version 0.8.143

## Calcul automatique des budgets horaires depuis les budgets financiers

- Les budgets horaires des dossiers sont désormais calculés à partir des budgets annuels HT déjà enregistrés dans NOVACAB Process.
- Le calcul divise chaque composante financière annuelle par le tarif horaire HT de vente défini par le cabinet pour la prestation correspondante.
- Prestations prises en charge : comptabilité, Box documentaire, paie, bilan, AG/AGO.
- Toute part du budget financier non ventilée dans les composantes est conservée dans une ligne « Autres prestations / budget global non ventilé », avec son propre tarif horaire. Aucun montant n'est perdu ni ventilé arbitrairement.
- Le détail des heures calculées par prestation est visible dans le suivi horaire.
- Les tarifs sont configurables par portefeuille et par exercice ; ils ne sont pas préremplis. Un budget ne passe en calcul automatique que lorsque les tarifs nécessaires sont renseignés.
- Les budgets horaires calculés se mettent à jour automatiquement lorsque le budget financier ou les tarifs changent.
- Les anciens budgets horaires manuels restent disponibles comme solution de repli lorsqu'un budget financier ou un tarif est manquant.
- Les budgets par mission restent explicitement répartis par un responsable : le budget financier annuel du dossier ne fournit pas de correspondance fiable entre une prestation tarifée et une tâche de mission. Aucun partage automatique arbitraire n'est effectué.
- Les consommations restent fondées sur les temps client des semaines validées dans NOVACAB Temps ; seuil d'alerte 80 %, dépassement à 100 %.

## Supabase

- Migration `20261219014445_process_time_budget_rates` : table `process_time_budget_rates` créée avec RLS et quatre politiques.
- Migration `20261219014544_process_time_budget_rates_access_and_flat_fee` : ajout de la catégorie `forfait` et lecture des tarifs autorisée aux membres actifs du portefeuille ; écriture réservée aux responsables autorisés.
- Vérification SQL : RLS active, 4 politiques, contraintes de service présentes, privilèges authenticated vérifiés.
- Aucun tarif horaire n'a été prérempli : 0 tarif configuré au moment de la vérification. Le cabinet doit renseigner sa grille de tarifs avant que les budgets soient calculés automatiquement.

## Vérifications

- Tests ciblés : 4 réussis, 0 échec.
- `npm run test:process` : 786 réussis, 0 échec, 1 ignoré (787 tests au total).
- Vérification syntaxique JSX du panneau par TypeScript : réussie.
- Build Vite non exécuté : Vite n'est pas installé dans cet environnement.
