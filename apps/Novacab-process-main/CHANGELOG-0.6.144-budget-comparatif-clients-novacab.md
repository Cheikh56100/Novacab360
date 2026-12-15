# Novacab Process 0.6.144 — Module Budget

- Renommage du module « Pilotage stratégique » en « Budget » dans la navigation et le titre de page.
- Le référentiel des clients Novacab constitue la base du comparatif : tous les clients accessibles sont affichés, y compris ceux sans budget Excel associé.
- Les budgets 2026 sont rapprochés via l'identifiant du client Novacab (`client_id`). Les montants HT/TTC, le CDM et le mode de facturation sont affichés lorsqu'une correspondance existe.
- Les clients sans correspondance affichent « Budget non renseigné » ; aucune création de client n'est effectuée depuis Excel.
- Les lignes de budget importées sont consultables dans le tableau comparatif unique.
