import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const allowedRoles = new Set([
  "collaborateur", "collaborateur_assistant", "directeur_mission",
  "chef_mission", "gestionnaire_paie", "expert", "admin",
]);
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  let authUserId: string | null = null;
  let teamId: string | null = null;
  try {
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Authentification requise." }, 401);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Session invalide ou expirée." }, 401);
    const actorId = authData.user.id;

    const { data: actors, error: actorError } = await admin.from("team")
      .select("id,role,roles,statut,portefeuille_id")
      .eq("auth_user_id", actorId).eq("statut", "actif").limit(2);
    if (actorError) throw actorError;
    // Le privilège plateforme est porté exclusivement par role=super_admin,
    // jamais par une simple valeur ajoutée dans le tableau roles.
    const isSuperAdmin = (actors || []).some((actor) => String(actor.role || "").toLowerCase() === "super_admin");
    if (!isSuperAdmin) return json({ error: "Action réservée au Super Admin actif." }, 403);

    const body = await req.json();
    const nom = String(body?.nom || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const portefeuilleId = String(body?.portefeuilleId || "").trim();
    const role = String(body?.role || "collaborateur").trim().toLowerCase();
    if (!nom || nom.length > 160) return json({ error: "Nom obligatoire (160 caractères maximum)." }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email) || email.length > 254) return json({ error: "Adresse e-mail invalide." }, 400);
    if (!allowedRoles.has(role)) return json({ error: "Rôle non autorisé." }, 400);
    if (!portefeuilleId) return json({ error: "Sélectionnez un cabinet." }, 400);

    const { data: cabinet, error: cabinetError } = await admin.from("portefeuilles")
      .select("id,nom,is_active").eq("id", portefeuilleId).maybeSingle();
    if (cabinetError) throw cabinetError;
    if (!cabinet || cabinet.is_active !== true) return json({ error: "Cabinet introuvable ou suspendu." }, 404);

    const { data: existing, error: existingError } = await admin.from("team")
      .select("id,statut").ilike("email", email).limit(1).maybeSingle();
    if (existingError) throw existingError;
    if (existing) return json({ error: "Cette adresse e-mail possède déjà une fiche membre NOVACAB." }, 409);

    const inviteOptions: { data: Record<string, unknown>; redirectTo?: string } = {
      data: { full_name: nom, nom, invited_by_platform: true, novacab_role: role, novacab_portefeuille_id: portefeuilleId },
    };
    const configuredRedirect = Deno.env.get("NOVACAB_INVITE_REDIRECT_URL");
    if (configuredRedirect) inviteOptions.redirectTo = configuredRedirect;
    const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, inviteOptions);
    if (inviteError || !invitation?.user?.id) throw new Error(inviteError?.message || "Création de l'invitation Auth impossible.");
    authUserId = invitation.user.id;
    teamId = crypto.randomUUID();

    const { error: teamError } = await admin.from("team").insert({
      id: teamId, nom, email, color: "#3B82F6", role, roles: [role], statut: "en_attente",
      portefeuille_id: portefeuilleId, auth_user_id: authUserId,
    });
    if (teamError) throw teamError;

    const { error: trackingError } = await admin.from("process_platform_user_invitations").insert({
      team_member_id: teamId, auth_user_id: authUserId, portefeuille_id: portefeuilleId,
      email, invited_by: actorId, status: "sent",
    });
    if (trackingError) throw trackingError;

    const { error: auditError } = await admin.from("process_platform_audit_log").insert({
      user_id: actorId, action: "platform.user.invited", cible: teamId,
      detail: { email, nom, portefeuille_id: portefeuilleId, role },
    });
    if (auditError) throw auditError;

    return json({ success: true, teamMemberId: teamId, email, cabinet: cabinet.nom,
      message: "Invitation envoyée. Le collaborateur pourra définir son mot de passe depuis le lien reçu par e-mail." });
  } catch (error) {
    if (teamId) {
      try { await admin.from("process_platform_user_invitations").delete().eq("team_member_id", teamId); } catch (_) {}
      try { await admin.from("process_platform_audit_log").delete().eq("cible", teamId); } catch (_) {}
      try { await admin.from("team").delete().eq("id", teamId); } catch (_) {}
    }
    if (authUserId) {
      try { await admin.auth.admin.deleteUser(authUserId); } catch (_) {}
    }
    return json({ error: error instanceof Error ? error.message : "Invitation impossible." }, 400);
  }
});
