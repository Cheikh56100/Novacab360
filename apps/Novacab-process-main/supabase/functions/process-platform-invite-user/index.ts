// Invitation utilisateur Novacab Process.
// SUPABASE_SERVICE_ROLE_KEY reste exclusivement côté Edge Function :
// elle sert uniquement à créer/supprimer le compte Auth et à écrire le suivi privé.
// La création de public.team passe par une RPC appelée avec le JWT du propriétaire.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...cors, 'Content-Type': 'application/json' },
});

// Rôles réellement autorisés par public.validate_team_roles().
// super_admin est volontairement exclu de l'administration des utilisateurs.
const allowedRoles = new Set([
  'admin',
  'expert',
  'directeur_mission',
  'chef_mission',
  'collaborateur',
  'collaborateur_assistant',
  'gestionnaire_paie',
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Authentification requise.' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) {
    return json({ error: 'Configuration serveur Supabase incomplète.' }, 500);
  }

  // Client appelant : conserve le JWT de l'utilisateur pour auth.uid() dans les RPC.
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Client privilégié : ne l'utiliser que pour Auth et la table de suivi privée.
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let authUserId: string | null = null;
  try {
    const { data: { user }, error: userError } = await caller.auth.getUser();
    if (userError || !user) return json({ error: 'Session invalide.' }, 401);

    // Vérifie le propriétaire côté serveur et journalise l'ouverture de l'espace.
    const { error: ownerError } = await caller.rpc('process_platform_open');
    if (ownerError) return json({ error: 'Action réservée au propriétaire de la plateforme.' }, 403);

    let input: Record<string, unknown>;
    try {
      input = await req.json();
    } catch {
      return json({ error: 'Corps de requête JSON invalide.' }, 400);
    }

    const email = String(input?.email || '').trim().toLowerCase();
    const nom = String(input?.nom || '').trim();
    const portefeuilleId = String(input?.portefeuilleId || '').trim();
    const roles = Array.isArray(input?.roles)
      ? [...new Set(input.roles.map((role: unknown) => String(role).trim().toLowerCase()))]
      : [];

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return json({ error: 'Adresse e-mail invalide.' }, 400);
    }
    if (!nom || nom.length > 160) {
      return json({ error: 'Le nom est obligatoire (160 caractères maximum).' }, 400);
    }
    if (!portefeuilleId || portefeuilleId.length > 160) {
      return json({ error: 'Sélectionnez un cabinet valide.' }, 400);
    }
    if (!roles.length || roles.length > 3 || roles.some((role: string) => !allowedRoles.has(role))) {
      return json({ error: 'Sélectionnez de 1 à 3 rôles autorisés.' }, 400);
    }

    const { data: cabinet, error: cabinetError } = await admin
      .from('portefeuilles')
      .select('id, nom')
      .eq('id', portefeuilleId)
      .maybeSingle();
    if (cabinetError) throw cabinetError;
    if (!cabinet) return json({ error: 'Cabinet introuvable.' }, 404);

    const { data: existingMembers, error: existingError } = await admin
      .from('team')
      .select('id')
      .ilike('email', email)
      .limit(1);
    if (existingError) throw existingError;
    if (existingMembers?.length) {
      return json({ error: 'Cette adresse e-mail est déjà rattachée à un membre Novacab.' }, 409);
    }

    // Crée le compte Auth et déclenche l'envoi de l'invitation.
    // Aucun compte Auth existant n'est réutilisé implicitement.
    const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: {
        nom,
        portefeuille_id: portefeuilleId,
        cabinet_nom: cabinet.nom,
        invited_by_platform: true,
      },
    });
    if (inviteError || !invitation?.user) {
      return json({ error: inviteError?.message || 'Supabase n’a pas créé le compte invité.' }, 409);
    }
    authUserId = invitation.user.id;

    const teamId = crypto.randomUUID();

    // IMPORTANT : cette RPC doit être appelée avec le client caller (JWT propriétaire),
    // jamais avec le client service_role, afin que auth.uid() identifie le propriétaire.
    // p_roles transmet la liste complète ; la RPC/trigger normalise role + roles.
    const { error: teamError } = await caller.rpc('process_platform_create_team_member', {
      p_id: teamId,
      p_nom: nom,
      p_email: email,
      p_auth_user_id: authUserId,
      p_portefeuille_id: portefeuilleId,
      p_role: roles[0],
      p_roles: roles,
    });

    if (teamError) {
      // L'e-mail a potentiellement déjà été envoyé. Supprimer le compte invalide le lien
      // d'invitation ; on le fait ici pour éviter un compte Auth orphelin sans fiche team.
      const { error: cleanupError } = await admin.auth.admin.deleteUser(authUserId);
      authUserId = null;
      const cleanupMessage = cleanupError
        ? ` Le nettoyage du compte Auth a également échoué : ${cleanupError.message}`
        : ' Le compte Auth provisoire a été supprimé ; le lien d’invitation éventuellement reçu est donc invalide.';
      return json({
        error: `La création du membre a été refusée par la base : ${teamError.message}.${cleanupMessage}`,
      }, 500);
    }

    // La RPC crée désormais team + suivi process_platform_user_invitations
    // + audit dans une seule transaction PostgreSQL. Ne pas réinsérer le suivi ici.

    // L'audit de création du membre est écrit par la RPC process_platform_create_team_member.
    return json({
      success: true,
      teamMemberId: teamId,
      email,
      roles,
      cabinet: cabinet.nom,
      message: 'Invitation envoyée. Le collaborateur pourra définir son mot de passe depuis le lien reçu par e-mail.',
    });
  } catch (error) {
    return json({
      error: error instanceof Error ? error.message : 'Erreur serveur lors de l’invitation.',
    }, 500);
  }
});
