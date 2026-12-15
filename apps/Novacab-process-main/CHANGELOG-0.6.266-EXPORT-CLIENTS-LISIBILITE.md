# 0.6.266 — Amélioration de l'extraction des fiches clients

- Ajustement calculé des largeurs de colonnes à partir des en-têtes et des données, avec une largeur maximale pour conserver une feuille exploitable.
- Renvoi à la ligne et hauteur des lignes adaptés aux contenus longs, notamment les adresses et les libellés d'activité.
- Conservation des identifiants SIREN/SIRET comme texte afin de préserver exactement les chiffres et les zéros éventuels.
- Récupération élargie du libellé d'activité depuis les champs structurés et les anciennes données disponibles (activité principale, libellé NAF, secteur).
- Aucun contenu n'est inventé : les informations absentes restent vides.
