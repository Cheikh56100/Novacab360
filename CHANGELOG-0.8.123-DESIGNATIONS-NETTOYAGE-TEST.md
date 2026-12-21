# NOVACAB Facturation 0.8.123 — Désignations MyUnisoft et nettoyage de test

- Le parseur Excel retire le code d'activité placé avant le séparateur « — » dans la désignation visible.
- La mission est traduite en famille lisible : EC → Expertise comptable, ABO → Abonnements & Services, SO → Social, etc.
- Les lignes sont ordonnées pour restituer l'ordre du modèle fourni : Expertise comptable avant Abonnements & Services.
- Le PDF n'imprime l'intitulé de famille qu'une fois pour un groupe de lignes consécutives.
- Les taux de TVA calculés à 19,99 % ou proches d'un taux standard sont normalisés au taux usuel (20 %, 10 %, 5,5 %, 2,1 %, 0 %) sans modifier les montants importés.
- Ajout temporaire d'un bouton de suppression groupée limité aux factures `source_system = myunisoft_excel` du client DAVIDSEN, dans le portefeuille courant. Confirmation par saisie de DAVIDSEN. Les autres factures ne sont pas ciblées.
