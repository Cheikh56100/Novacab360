# NOVACAB 360 — 0.8.178

## Direction visuelle « clarté Nova » (couche commune aux 7 applications)
- Nouveau `packages/ui/src/novacab-clarte-nova.css`, chargé en dernier (après `novacab-brand-system.css`) par Process, Compta, Portail, Temps, Suivi Avis, Suivi AGO et Facturation. Tokens et habillage uniquement ; aucune logique métier modifiée.
- Couleurs : bleu nuit `#0E2640` et bleu `#087FCE` conservés ; bouton principal `#0A6EBD` (texte blanc ≥ 5:1). Dégradé réservé à `.nova-feature` (carte vedette), à la bannière d'accueil et à l'en-tête mobile.
- Surfaces : fond `#F3F6FA`, cartes blanches de 18 px, ombre douce au lieu des bordures.
- Typographie : Manrope (titres), Inter (texte), chiffres tabulaires dans les tableaux.
- Statuts : `.status-pill`, `.planning-status` et nouvelles classes `.nova-status--ok|--warn|--late` (puce + texte, contraste ≥ 4,5:1 testé).
- Barres : `.progress` (Temps) et `.budget-progress` (budget) passent au rouge au-delà de 90 % (`novacab-clarte-nova.js`, lecture du `width` inline).
- Navigation : rail plus fin (232 px déployé), pastille bleue sur l'élément actif, raccourci « Ctrl K » affiché dans la recherche du haut (la recherche globale existait déjà dans `novacab-shell.js`).
- Mobile : en-tête dégradé, cartes chiffres clés sur 2 colonnes.

## Non fait dans cette version
- Barre d'onglets en bas (mobile) : demande du balisage dans chaque application.
- Écran sombre et variantes.

## Validation
- `node --test packages/ui/tests/*.test.js` : 39/41 ; les 2 échecs (`time-admin-form-presentation`, Temps) existaient avant cette version.
- Build Vite et rendu visuel non vérifiés ici (dépendances non installées).

## 0.8.179 — correctifs
- Barre latérale : textes, libellés de section, icônes, sélecteur d'espace et pied de barre passent en bleu-gris foncé (contraste ≥ 4,5:1) ; ils héritaient des couleurs pâles prévues pour un fond bleu nuit.
- Logo : suppression du second « N » dans l'en-tête du portail (`.platform-brand`) — le marqueur `::before` de `novacab-brand-system.css` n'est plus ajouté quand une image de logo est déjà présente (même règle pour `.fact-brand`, `.app-brand`, `.ago-brand`).

## 0.8.180 — barre latérale
- Suppression de la pastille bleue de produit (« Administration & Direction », « Comptabilité », etc.) sous le logo.
- Bloc marque réorganisé : logo + NOVACAB sur une ligne, phrase d'accroche complète en dessous (elle n'est plus recouverte).
- Barre latérale ouverte : le contenu se décale de 232 px au lieu d'être masqué (Process, Compta, Suivi AGO/Avis, Facturation, Temps, Portail). Sur mobile (≤ 720 px) la barre reste en superposition.

## 0.8.181 — en-tête commun de la suite
- Toutes les applications (Compta, Process, Facturation, Temps, Suivi AGO, Suivi Avis) reprennent l'en-tête du portail : dégradé bleu nuit `#061a3c → #082b53 → #06446d`, logo, « NOVACAB 360 / VOTRE PLATEFORME DE GESTION », recherche (Ctrl K), puis utilisateur, notifications et déconnexion existants.
- Réalisé sans toucher au code des pages : `novacab-clarte-nova.js` ajoute le bloc marque et la recherche dans l'en-tête de chaque application et masque l'ancienne marque ; le portail n'est pas modifié.
- Compta et Process : en-tête fixe pleine largeur, barre latérale placée dessous (le logo n'y est donc plus répété).
- Une pastille discrète indique le logiciel courant (Compta, Process, Temps…).
- Textes de l'en-tête et du repère Ctrl K portés à 12 px minimum (règle de la charte, test « aucun texte de moins de 12 px »).

## 0.8.182 — correctifs en-tête et encadrés bleus
- Encadrés bleus (bandeau d'accueil du portail, cartes vedettes, bannières de connexion) : titres et textes forcés en clair ; « Bonjour … » n'était plus lisible (règle du portail `.platform-hero h1{color:#1f3a56}`).
- Bouton POP de l'en-tête : fond verre dépoli, texte et icône blancs (il était blanc sur blanc).
- Pastille de notifications : n'est plus rognée, plus grande, contour bleu nuit.
- Les fenêtres déroulantes (POP, notifications, profil) gardent un texte foncé sur fond blanc.

## 0.8.183 — correctifs
- Temps : « Uncaught ReferenceError: navExpanded is not defined » (App.jsx:63). L'état de la barre latérale était utilisé sans être déclaré (défaut déjà présent dans 0.8.177) ; ajout de `const [navExpanded,setNavExpanded]=useState(false)`.
- En-tête : initiales de l'avatar (à côté du nom et du rôle) en bleu nuit sur fond blanc ; elles étaient blanches sur blanc.
