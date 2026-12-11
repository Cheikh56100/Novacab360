# 0.6.278 — Fondation du coût de production par dossier

## Novacab Process uniquement
- Ajout d'une saisie sécurisée du temps passé par dossier dans `process_client_time_entries`.
- Un collaborateur ne peut créer des temps qu'en son nom et sur un dossier auquel il a accès.
- Les collaborateurs consultent leurs propres saisies ; les responsables habilités consultent les temps du portefeuille.
- Les collaborateurs ne peuvent modifier/supprimer que leurs brouillons ou saisies rejetées. La validation est réservée aux responsables habilités.
- Ajout du paramètre `annual_productive_hours` aux coûts collaborateurs. Il reste facultatif : aucune marge de production n'est calculée tant qu'il n'est pas renseigné.
- Ajout d'un moteur de consolidation client séparant budget, facturation HT, encaissements, temps validés et coût de production.
- Les factures brouillon, annulées et créditées sont exclues du chiffre facturé. Les encaissements sont présentés séparément.

## Limites explicites
- Cette version ajoute le schéma, les règles RLS et le moteur de calcul ; l'écran de saisie/validation des temps reste à raccorder à la navigation Process.
- Les données MyUnisoft restent en staging : aucun rapprochement automatique n'alimente encore les factures ou encaissements Novacab.
- La migration doit être appliquée et testée en préproduction avant toute activation.
- Ajout de l'écran « Temps passés » au module Budget, accessible aux membres du portefeuille ; les responsables habilités disposent d'une file de validation/rejet.
- Ajout au tableau de rentabilité d'une vue par client séparant budget, facturation HT, encaissements, temps validés, coût de production, marge et écart au budget.
- Les factures brouillon/annulées/créditées sont exclues ; une marge reste « non calculable » si aucun temps n'a été validé ou si un coût horaire manque.
