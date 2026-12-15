# Évolution 0.6.102 — Simulateur de revalorisation des honoraires

## Emplacement
Cockpit financier > Honoraires comptables, sous le tableau de surveillance des augmentations.

## Fonctionnalités
- Sélection individuelle des clients actifs disposant d'honoraires annuels HT.
- Sélection ou désélection de l'ensemble du portefeuille.
- Simulation de trois taux prédéfinis : +5 %, +10 % et +15 %.
- Calcul en temps réel des honoraires après hausse, du gain annuel HT et de son équivalent mensuel.
- Synthèse du nombre de clients sélectionnés, du montant actuel et du nouveau total annuel.

## Règles de gestion
- Le calcul comprend les honoraires comptables annuels HT et les honoraires de paie mensualisés annualisés sur 12 mois.
- Les dossiers suspendus et les dossiers sans montant annuel sont exclus.
- La simulation est indicative et n'enregistre aucune modification dans Supabase ni dans les fiches clients.
- Aucun contrat, facture ou tarif réel n'est modifié.

## Données et migration
Aucune migration Supabase n'est nécessaire. Le simulateur réutilise les profils d'honoraires déjà chargés par le Cockpit financier.
