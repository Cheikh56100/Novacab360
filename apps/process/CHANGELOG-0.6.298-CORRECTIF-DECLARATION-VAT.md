# Novacab Process 0.6.298 — Correctif déclaration TVA

- Consolidation des anciennes valeurs TVA dans une seule constante `LEGACY_VAT_REGIMES`.
- Conservation des valeurs historiques `Non applicable`, `Réel simplifié`, `Réel mensuel` et `Réel trimestriel`.
- Vérification statique : une seule déclaration de `LEGACY_VAT_REGIMES` dans `src/clients/ClientCreationPage.jsx`.

Installation : extraire cette archive dans un nouveau dossier (ne pas fusionner avec l’ancien dossier), puis relancer `npm install` si nécessaire et `npm run dev`.
