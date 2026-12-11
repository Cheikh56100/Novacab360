# Novacab Process 0.6.132 — Réimport Excel en mise à jour

- Le bouton « Reprendre un tableau Excel » rapproche désormais une ligne d'une lettre existante du même client et du même type.
- Une ligne correspondante met à jour la lettre existante au lieu de créer une seconde lettre/dossier.
- Pour un client ayant plusieurs lettres, le rapprochement se fait par objet ; si l'objet ne permet pas de lever l'ambiguïté, la ligne est laissée à vérifier plutôt que de modifier la mauvaise lettre.
- Les cellules Excel vides ne remplacent pas les informations déjà enregistrées.
- Le récapitulatif distingue les créations, les mises à jour et les lignes inchangées.
- Les dossiers clients ne sont jamais créés à partir du classeur : le fichier sert à rapprocher les clients déjà présents dans Novacab.
