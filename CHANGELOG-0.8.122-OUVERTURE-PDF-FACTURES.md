# NOVACAB Facturation 0.8.122 — Ouverture directe du PDF

- Le bouton « Ouvrir » d’une facture ou d’un devis enregistré affiche désormais directement le document mis en page, sans afficher l’éditeur.
- Ajout d’une barre d’actions hors impression : retour à la liste et impression / enregistrement en PDF.
- Les liens profonds `?invoice=<id>` ouvrent également directement le document.
- Les coordonnées client historisées dans `client_snapshot` sont prioritaires pour les documents déjà émis, afin d’éviter qu’une fiche client modifiée ultérieurement ne change le destinataire d’une ancienne facture.
- La vue PDF conserve les données, lignes, montants et identité du document sélectionné.
