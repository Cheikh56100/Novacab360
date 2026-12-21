# NOVACAB Process — Correctif UI 0.8.114

## Demande
Appliquer dans NOVACAB Process la présentation validée sur NOVACAB Compta : fonds blancs, titres et textes anthracite/noirs lisibles. Éviter absolument le blanc sur blanc et les textes trop pâles.

## Modifications
- Cockpit « Pilotage & Performance » : suppression du bandeau bleu/gris dégradé au profit d'un en-tête blanc bordé, avec titre anthracite et textes secondaires gris contrastés.
- Vue d'ensemble : cartes KPI du portefeuille forcées en blanc, y compris la carte « Dossiers actifs » qui ne doit plus être sombre ; libellés, valeurs et descriptions en anthracite.
- Planning & Échéances : renforcement du contraste de l'eyebrow et du texte descriptif sur le cadre blanc.
- Aucun changement fonctionnel ou de données.

## Vérifications
- Tests Process : 760 réussis, 0 échec, 1 ignoré (sur 761 tests).
- 3 tests de non-régression ajoutés pour les fonds blancs et textes foncés.
- Compilation Vite tentée mais non réalisable dans cet environnement : exécutable `vite` absent (`vite: not found`).
- Aucun test navigateur effectué.
- Aucune migration ni modification Supabase.
- La version locale/principale n'a pas été modifiée : correctif préparé dans la copie indépendante.
