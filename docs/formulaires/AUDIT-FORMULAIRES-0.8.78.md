# Audit initial des formulaires NOVACAB — base 0.8.78

## Périmètre et méthode

Analyse statique des sources JSX/TSX présentes dans l'archive `NOVACAB360-0.8.78-BARRE-LATERALE-COMPACTE`. Les chiffres ci-dessous comptent les balises `form`, `input`, `select` et `textarea` directement présentes dans les fichiers de l'application. Ils ne comptent pas les composants importés depuis une autre application, les champs créés dynamiquement ni les formulaires inclus dans des composants partagés.

## Inventaire statique

| Logiciel | Fichiers JSX/TSX analysés | Formulaires déclarés | Champs input | Select | Textarea | Observation |
|---|---:|---:|---:|---:|---:|---|
| Portail NOVACAB 360 | 2 | 6 | 19 | 9 | 1 | Formulaires d'administration, invitations, catalogue et paramètres. |
| NOVACAB Compta | 34 | 20 | 253 | 185 | 43 | Grand volume de champs, plusieurs modules et styles hérités. |
| NOVACAB Process | 55 | 24 | 299 | 217 | 74 | Grand volume, formulaires métiers et styles historiques encore visibles. |
| Suivi Avis | 1 | 0 | 6 | 4 | 1 | Champs de recherche, filtres et action dans le panneau dossier ; pas de balise `<form>` dans le fichier principal. |
| Suivi AGO | 1 | 0 | 0 | 0 | 0 | L'écran principal délègue à `AgeAgoPage` partagé depuis Process ; les champs réels sont à auditer dans ce composant partagé. |
| NovaCab Facturation | 2 | 1 | 2 | 0 | 0 | L'application importe `BillingPage` et `CollectionsPage` depuis Process : l'essentiel des formulaires est partagé. |
| NOVACAB Temps | 2 | 2 | 9 | 5 | 0 | Formulaires de saisie d'activité et de déclaration d'absence. |
| OFX Bridge | bundle web compilé | — | — | — | — | Ressources livrées en bundle minifié dans `apps/portal/public/ofx-bridge`; le code source des formulaires n'est pas présent sous forme de composants lisibles dans cette archive. |

## Constats visuels et ergonomiques

1. **Divergence de styles entre les applications.** Compta dispose d'un design system bleu ardoise et de règles de champs relativement globales. Process conserve des styles locaux beige/gris dans plusieurs formulaires d'administration et de profil. Le portail utilise ses propres classes (`platform-form-field`). Temps, Facturation, Suivi Avis et Suivi AGO disposent de feuilles de styles dédiées.
2. **Composants métiers partagés mais habillages différents.** Facturation réutilise les écrans de facturation de Process ; Suivi AGO réutilise l'écran `AgeAgoPage`. Il faut donc distinguer le logiciel qui héberge l'écran et le composant réellement responsable du formulaire.
3. **Densité importante dans Compta et Process.** La quantité de champs appelle une hiérarchie visuelle plus nette : sections, regroupements cohérents, champs pleine largeur uniquement lorsque nécessaire, et formulaires longs organisés en étapes quand le parcours métier le justifie.
4. **Règles de saisie à rendre plus explicites.** Les libellés, champs obligatoires, aides, erreurs et états désactivés doivent suivre un langage commun. Les placeholders ne doivent pas remplacer les libellés.
5. **Responsive à vérifier par écran.** Les grilles à deux colonnes doivent passer proprement à une colonne sur téléphone ; les actions doivent rester accessibles et les panneaux modaux/drawers ne doivent pas déborder.
6. **OFX Bridge à traiter séparément.** L'archive ne contient que le bundle compilé pour l'interface embarquée ; il faut retrouver le dépôt source ou les composants d'origine avant de modifier les vrais formulaires de cet outil.

## Socle proposé dans la maquette

- Champs standardisés : hauteur, rayon, bordure, focus visible, typographie et états désactivés.
- Libellés persistants, indicateur de champ requis et texte d'aide contextuel.
- Grille deux colonnes sur écran large et une colonne sur mobile.
- Sections titrées et numérotées pour les formulaires longs.
- Actions principales/secondaires constantes et distinctes.
- Messages de validation au niveau du champ et résumé d'erreurs en tête de formulaire lorsque nécessaire.
- Contrôles spécifiques préservés : fichiers, cases à cocher, dates, montants, sélecteurs métier et recherches de dossiers.

## Limites de cette première passe

- Audit statique : aucune donnée Supabase n'a été lue ou modifiée.
- Aucun formulaire métier de production n'a été modifié dans cette étape.
- La maquette HTML est une démonstration autonome : ses boutons sont volontairement non connectés et ne sauvegardent aucune donnée.
- Les règles de validation et permissions doivent être reprises depuis les composants réels lors de l'intégration, sans les réinventer.
- Il faudra compléter l'audit visuel avec une exécution des applications et des captures desktop/mobile, puis tester les cas d'erreur et les parcours de soumission.

## Étape suivante

Après validation de la direction visuelle, intégrer les styles et composants communs progressivement, en commençant par les formulaires transverses les plus utilisés (fiche client, mission, administration), puis les formulaires propres à chaque logiciel. Conserver les comportements métier, les schémas Supabase, les droits et les routes inchangés.
