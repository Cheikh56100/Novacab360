# NOVACAB 360 — 0.8.54

## Suivi Avis
- Corrige la restauration et l'affichage des métadonnées du dernier import.
- Ajoute le panneau de détail d'un dossier et de ses avis fiscaux.
- Ajoute la création et le changement de statut des actions de suivi.
- Ajoute les commentaires des actions.
- Ajoute le rattachement et la consultation sécurisée des PDF CFE dans le bucket privé.
- Renforce les policies RLS des imports, enregistrements, actions, commentaires, documents et objets Storage avec le droit logiciel `suivi-avis`.

## Suivi AGO
- Ajoute un test de contrôle du point d'entrée autonome, de la session et de l'habilitation `suivi-ago`.
- Continue à réutiliser le moteur AGE / AGO métier existant, sans dupliquer ses règles.

## Tests
- `npm run test:all` : 1 442 réussis, 1 ignoré, aucun échec.
- Vérification de syntaxe JSX : Suivi Avis et Suivi AGO sans diagnostic.
- Build Vite unifié non exécuté : installation npm indisponible / expirée dans cet environnement.
