-- Novacab Process — le rôle Directeur de mission ouvre le portefeuille entier.
-- L'affectation individuelle « directeurMission » sur une fiche client n'est plus
-- un critère d'accès : les autres rôles ne gagnent aucun droit via ce champ historique.
-- Migration additive : aucune donnée client ni policy existante n'est supprimée.

create or replace function public.pilotage_can_access_client_data(
  p_portefeuille_id text,
  p_data jsonb
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.team t
    where t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = p_portefeuille_id
      and lower(coalesce(t.statut, 'actif')) = 'actif'
      and (
        -- Les experts et directeurs de mission actifs disposent du portefeuille complet
        -- par leur rôle d'équipe, sans affectation sur chaque fiche client.
        public.pilotage_is_full_dossier_manager(p_portefeuille_id)
        or (
          coalesce(p_data->>'collaborateur_id', p_data->>'responsable_id', p_data->>'responsableId') = t.id::text
          or p_data->>'expert_id' = t.id::text
          or p_data->>'chefMission_id' = t.id::text
          or p_data->>'collaborateurAssistant_id' = t.id::text
          or (
            nullif(trim(p_data->>'collaborateur_id'),'') is null
            and nullif(trim(p_data->>'responsable_id'),'') is null
            and nullif(trim(p_data->>'responsableId'),'') is null
            and lower(trim(coalesce(p_data->>'collab',''))) = lower(trim(coalesce(t.nom,'')))
          )
          or (nullif(trim(p_data->>'expert_id'),'') is null and lower(trim(coalesce(p_data->>'expert',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'expert'),'') <> '')
          or (nullif(trim(p_data->>'chefMission_id'),'') is null and lower(trim(coalesce(p_data->>'chefMission',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'chefMission'),'') <> '')
          or (nullif(trim(p_data->>'collaborateurAssistant_id'),'') is null and lower(trim(coalesce(p_data->>'collaborateurAssistant',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'collaborateurAssistant'),'') <> '')
        )
      )
  );
$$;

revoke all on function public.pilotage_can_access_client_data(text, jsonb) from public, anon;
grant execute on function public.pilotage_can_access_client_data(text, jsonb) to authenticated;
