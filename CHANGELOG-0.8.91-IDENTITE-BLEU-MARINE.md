# NOVACAB 360 — 0.8.91 — Identité bleu marine (suppression du noir et du brun)

- Nouvelle feuille commune `packages/ui/src/novacab-light-theme.css`, chargée en dernier dans les 7 applications
  (Process, Compta, Suivi AGO, Suivi Avis, Temps, Facturation, Portail). Toutes les couleurs se changent dans ses variables `--nc-*`.
- Barres latérales, bandeaux, en-têtes, écrans de connexion : bleu marine de la charte (#061a3c → #06446d), même teinte que la capture de référence.
- Boutons principaux : dégradé bleu cyan (#087fce → #07a0ef). Élément de menu actif : cyan.
- Textes : bleu ardoise #1f3a56 (plus de noir chaud) ; fonds et bordures neutres chauds remplacés par des gris-bleus clairs.
- Mode sombre du portail supprimé (bouton masqué, `prefers-color-scheme: dark` retiré).
- Extensions navigateur (auto-saisie, suivi-ago, suivi-avis) : fonds sombres convertis en bleu.
- Aucune règle métier, donnée ou migration Supabase modifiée. Les 7 builds passent.
