# Novacab Process 0.6.312 — Libellé automatique de l'activité principale

- Normalisation des codes APE/NAF (avec ou sans point).
- Récupération du libellé officiel NAF rév.2 auprès du point RDF/SPARQL de l'Insee lorsque le registre entreprise ne renvoie que le code.
- Préremplissage à la création d'un client et lors de l'enrichissement de sa fiche.
- Complément automatique des fiches existantes à l'ouverture, uniquement si « Activité principale » est vide.
- Aucune valeur saisie manuellement n'est écrasée ; aucun libellé n'est inventé en cas de code inconnu ou de service indisponible.
- Aucun changement de schéma Supabase requis.
