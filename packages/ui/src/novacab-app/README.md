# Socle visuel des applications NOVACAB (Compta et Process)

Ce dossier est la **source unique** de l'identité visuelle de NOVACAB Compta, reprise à l'identique par NOVACAB Process depuis la version 0.8.115.
Les fichiers sont ceux de NOVACAB Compta, déplacés ici sans modification : le rendu de Compta est inchangé (contrôlé au pixel près sur 16 écrans).

| Fichier | Contenu | Origine |
|---|---|---|
| `base.css` | Coque (barre latérale, barre supérieure, zone de contenu), typographie, en-têtes de page, cartes, tableaux, boutons, formulaires, fenêtres, états vides, responsive | `apps/Novacab-compta-main/src/styles.css` |
| `design-system.css` | Raffinements : espacements, rayons, ombres, en-têtes de tableaux, champs | `novacab-design-system.css` de Compta |
| `brand.css` | Marque bleu marine / cyan : barre latérale, pastille produit, connexion en deux panneaux | `brand-overrides.css` de Compta |
| `layout.css` | Gouttière de page commune (`--page-gutter`) | `layout-uniform.css` de Compta |
| `distribution.css` | Panneau « Répartition de mes dossiers » (composant commun) | fin de `missions.css` de Compta |

## Ordre de chargement (identique dans les deux applications)

```
feuilles des composants  →  base.css  →  [modules de l'application]  →  design-system.css  →  brand.css  →  layout.css
→  packages/ui : novacab-original-brand, novacab-form-system, novacab-light-theme, novacab-comfort, novacab-brand-system
```

Dans Compta, `[modules de l'application]` est `visual-dark-fixes.css` ; dans Process, c'est `apps/Novacab-process-main/src/styles.css`.

## Jetons

Les couleurs viennent des variables définies dans `../novacab-light-theme.css` :

- surfaces et textes : `--bg`, `--surface`, `--surface-soft`, `--surface-hover`, `--border`, `--border-soft`, `--text`, `--text-2`, `--muted`, `--faint` ;
- accent : `--accent`, `--accent-soft`, `--accent-text` ;
- statuts fonctionnels (valeurs de Compta) : `--nc-success`, `--nc-warning`, `--nc-danger`, `--nc-info` et leurs variantes `-soft`.

## Règles

1. Une modification d'apparence commune se fait **ici**, jamais dans une application : elle s'applique alors à Compta et à Process en même temps.
2. Les feuilles propres à Process (`styles.css` et les feuilles de ses modules) ne décrivent que la **mise en page** de ses écrans. Elles n'emploient aucune couleur en dur : uniquement les variables ci-dessus. Le test `apps/Novacab-process-main/tests/compta-design-system.test.js` le vérifie.
3. Un composant affiché par les deux applications (en-tête de page, fiche client, cartes KPI…) n'est jamais restylé dans Process.
4. Pas de couche de « rattrapage » chargée en dernier, pas d'accumulation de `!important`.
