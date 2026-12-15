# 0.6.189 — Correction du calendrier AGE / AGO

- Le suivi annuel porte sur un exercice comptable clôturé.
- En année civile N, le dernier exercice annuel proposé est N-1.
- Les lignes 2026 et 2027 ne sont donc plus affichées dans le suivi en 2026.
- Les historiques futurs éventuellement déjà enregistrés en base sont masqués, sans suppression ni modification des données Supabase.
- La date limite de six mois est conservée : pour une clôture au 31/12/2025, échéance au 30/06/2026.
- Les exports Excel et PDF reprennent automatiquement le périmètre corrigé de l'écran.
