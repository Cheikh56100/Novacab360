# NOVACAB 360 — 0.8.186

- En-tête commun : le « 360 » de la marque est bleu (#07A0EF) dans Compta, Process, Temps, Facturation et Suivi Avis, comme dans le portail. Cause : la règle « texte blanc » de l'en-tête (`novacab-clarte-nova.css`) l'emportait sur la couleur du « 360 ». Correction unique dans la couche commune, aucune modification par application.
- Test ajouté dans `packages/ui/tests/clarte-nova.test.js`.
