# Évolution 0.6.85 — Administration devient le seul point d'entrée

## Passerelles métiers
- **Retirées** de la liste : « Lettres de mission » et « Gestion EBICS ». Le menu ne garde que « Administration » pour ces sujets.
- Tout se fait désormais dans **Administration** : consulter, modifier, ajouter, retirer.

| Cadre | Ce qu'on peut faire sans quitter Administration |
|---|---|
| EBICS | Suivi par dossier + bouton **Gérer les banques** : ajout, statut, date d'activation, suppression, reprise depuis Novacab, export PDF (le moteur de l'ancienne page est intégré tel quel). Les synthèses se relisent au retour. |
| Lettres de mission | Cases envoyée / signée client / signée expert, **commentaire**, **retrait de la lettre du suivi** (clic sur la ligne). |
| Facturation électronique | Idem + avancement du dispositif (diagnostic, logiciel, PA, OPCO). |
| Lettres exceptionnelles | Ajout, **modification de l'objet et du commentaire**, cases, retrait. |

Les fiches clients (onglet « Lettres de mission ») et la création de client gardent leur suivi des lettres : ce sont les fiches des dossiers, pas des passerelles. Les types « Social / paie », « Juridique » et « Autre » ne se gèrent que depuis la fiche client.
L'ancienne page de vue d'ensemble des lettres (`EngagementLettersPage.jsx`) est supprimée.

## Facturation électronique : PA choisie par le client
- Nouvelle option **« choisie par le client »** (case directement dans la ligne, et liste « Qui a choisi la plateforme ? » dans le détail).
- Le **nom de la plateforme devient facultatif** dans ce cas ; le dossier compte comme « plateforme choisie » et sort du filtre « Plateforme à choisir ».
- L'**inscription** reste suivie : elle exige un nom **ou** le choix du client (message clair sinon, même règle que la base).
- Nouveaux : filtre « PA choisie par le client », indicateur « dont choisie par le client », colonne « dont PA client » dans la synthèse par CDM.
- Reprise CSV : colonne facultative `pa_client` (oui / non).

## Migration à appliquer
`supabase/migrations/20261229_pilotage_fe_pa_client_choice.sql`, après `20261228`. Additive et rejouable : ajoute la colonne `pa_chosen_by_client` et assouplit la contrainte « inscription ⇒ nom de plateforme ». Non rejouée sur une vraie base : tester d'abord sur un environnement de test.

## Contrôles
Tests : 317 réussis, 1 ignoré (CSV hors dépôt), 0 échec (dont 6 nouveaux). Build Vite réussi.
