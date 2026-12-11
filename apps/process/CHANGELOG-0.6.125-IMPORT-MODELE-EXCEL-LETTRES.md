# Novacab Process 0.6.125 — Reprise du modèle Excel des lettres de mission

- Mise à jour de « Reprendre un tableau Excel » dans les cadres Lettres de mission.
- Reconnaissance des intitulés du modèle `Suivi LM` : société, compte client, type de lettre, envoi, signatures client/expert, dates, objet et commentaire.
- Rapprochement des dossiers par numéro de compte, numéro de dossier, SIREN/SIRET puis raison sociale exacte.
- Import des dates d'envoi et de signature dans les champs correspondants.
- Filtrage sur le type de lettre du cadre courant ; les types différents sont ignorés.
- Conservation de la compatibilité avec l'ancien format CSV.
- Les lettres déjà suivies ne sont pas écrasées ; une prévisualisation et une confirmation restent nécessaires.
- Import direct du classeur `.xlsx` depuis l’onglet `Suivi LM`, avec CSV conservé comme solution de repli.
