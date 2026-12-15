# Novacab Process 0.6.284 — Indicateurs cliquables et socle annuaire FE

## Réalisé
- Le KPI « Reste (client) » ouvre maintenant la liste dont le nombre correspond exactement au compteur, y compris les dossiers sans lettre suivie ou non encore signée.
- Dans le suivi FE, les indicateurs de reste, plateforme choisie, choix client, inscription déclarée, vérification annuaire et qualification du périmètre ouvrent leurs listes dédiées.
- Les indicateurs distinguent l'inscription déclarée par le cabinet d'un résultat vérifié par une source officielle/partenaire.
- Les dossiers actifs sont tous conservés ; leur qualification FE vaut « À qualifier » par défaut, sans déduction abusive depuis le seul SIREN ou la forme juridique.
- Le régime TVA, le régime fiscal et la catégorie fiscale de la fiche client sont visibles pour aider à la qualification.
- Plusieurs plateformes agréées peuvent être enregistrées sur un dossier, avec usage réception, émission ou les deux.
- Un historique append-only des vérifications d'annuaire est prévu dans Supabase. Les résultats officiels sont réservés à un connecteur serveur ; le navigateur ne peut pas les falsifier. Les statuts sont normalisés selon le référentiel AIFE : PA active, PA à venir, PA absente, non vérifié, erreur.

## Limites / prérequis
- La connexion effective à l'annuaire AIFE n'est pas activée dans cette version. L'accès à l'API Annuaire G2B est documenté pour les plateformes agréées et Chorus Pro ; l'éligibilité d'un cabinet comptable à un accès direct n'est pas établie. Le cabinet doit confirmer quelles plateformes agréées fournissent une API ou un flux exploitable pour ses clients.
- Aucun résultat n'est présenté comme « vérifié » tant qu'un connecteur autorisé ne l'a pas écrit côté serveur.
- Migration Supabase à appliquer une seule fois : `20270131_pilotage_fe_directory_multiplatform.sql`, après les migrations historiques de création/enrichissement de `pilotage_fe_followup` (20261228, 20261229, 20270102, 20270104) et après le correctif de droits 20270129.
- Ne pas appliquer la copie présente dans le dossier de référence Compta : la migration est commune et doit être exécutée une seule fois sur la base partagée.

## Tests
- Process : `npm test` — 672 réussis, 0 échec, 1 ignoré.
- Compta : `npm test` — 253 réussis, 0 échec.
- Analyse syntaxique TypeScript des composants JSX/JS modifiés : OK.
- Build Vite non vérifié : `vite` absent de l'environnement ; `npm ci` a dépassé le délai disponible.
