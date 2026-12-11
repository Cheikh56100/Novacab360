
## 0.8.26 — Harmonisation visuelle transversale

- Étend le socle NOVACAB Process aux cinq familles d’écrans : navigation, tableaux/répertoires, fiches/formulaires, tableaux de bord, fenêtres/notifications.
- Renforce les états actifs, les contrastes, les champs, les tableaux, les modales et les popovers.
- Ajoute des règles responsives et d’impression communes.
- Aucun changement métier, de permissions, de base de données ou de Supabase.
- Tests : CORE 82, Process 772 (+ 1 ignoré), Compta 324, Portail 5, UI 4 ; total 1 187 réussis, 0 échec, 1 ignoré.
- Build Vite non exécuté dans l’environnement de préparation (installation npm expirée) ; à valider localement.

## 0.8.27 — Restauration des couleurs de navigation

- Corrige la surcharge CSS qui imposait un menu latéral blanc et un état actif gris.
- Restaure les styles navy/cyan natifs de NOVACAB Process et conserve les `brand-overrides.css` de Compta.
- Conserve les améliorations des quatre autres familles d'écrans et les ajustements non liés à la couleur de la navigation.
- Ajoute un test de non-régression des identités de navigation des deux applications.
- Tests UI : 5 réussis, 0 échec. Contrôle syntaxique du build unifié : réussi.
- Build Vite complet et validation navigateur : à effectuer sur l'environnement local/préproduction.
