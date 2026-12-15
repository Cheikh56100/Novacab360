# Évolution 0.6.111 — Mode clair et mode sombre

## Objectif
Novacab Process propose désormais deux thèmes d'interface :
- **Mode clair** : thème initial et valeur par défaut pour les nouvelles installations ou les navigateurs sans préférence enregistrée.
- **Mode sombre** : thème Dark Premium bleu nuit / ardoise / turquoise.

## Fonctionnement
- Un bouton dans la barre supérieure permet de basculer entre les deux thèmes.
- Le choix est mémorisé localement dans le navigateur (`localStorage`, clé `novacab-process-theme`).
- Au premier lancement, en l'absence de préférence, le mode clair est activé.
- Le thème s'applique à l'ensemble de l'interface principale et est conservé après actualisation.
- Aucun changement de données métier, de permissions ou de schéma Supabase.

## Contrôles
- Tests automatisés : 363 réussis, 0 échec, 1 ignoré.
- Compilation Vite : non exécutée, l'installation des dépendances a expiré dans l'environnement de contrôle.
