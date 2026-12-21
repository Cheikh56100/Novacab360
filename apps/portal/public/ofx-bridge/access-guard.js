(() => {
  const deny = (message) => {
    document.body.innerHTML = `<main style="font:16px system-ui;max-width:560px;margin:12vh auto;padding:24px;color:#172033"><h1>Accès OFX Bridge non autorisé</h1><p>${message}</p><a href="/">Retour à NOVACAB 360</a></main>`;
  };
  async function run() {
    const config = window.NOVACAB_SUPABASE_CONFIG || {};
    const url = String(config.url || '').replace(/\/$/, '');
    const key = String(config.anonKey || '');
    if (!url || !key) { deny('Configuration Supabase du portail introuvable. Vérifiez apps/portal/.env.local puis redémarrez npm run dev:local.'); return; }
    let projectRef = '';
    try { projectRef = new URL(url).hostname.split('.')[0]; } catch {}
    const storageKey = `sb-${projectRef}-auth-token`;
    let stored;
    try { stored = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch {}
    let token = stored?.access_token;
    if (!token) {
      for (let i = 0; i < localStorage.length; i++) {
        const name = localStorage.key(i);
        if (!name || !/^sb-.+-auth-token$/.test(name)) continue;
        try {
          const candidate = JSON.parse(localStorage.getItem(name) || 'null');
          if (candidate?.access_token) { token = candidate.access_token; break; }
        } catch {}
      }
    }
    if (!token) { deny('Aucune session NOVACAB active trouvée. Connectez-vous au portail puis réessayez.'); return; }
    const headers = { apikey: key, Authorization: `Bearer ${token}` };
    const userResponse = await fetch(`${url}/auth/v1/user`, { headers });
    if (!userResponse.ok) { deny('La session NOVACAB n’a pas pu être vérifiée auprès du projet Supabase du portail. Déconnectez-vous puis reconnectez-vous au portail.'); return; }
    const user = await userResponse.json();
    const get = async (path) => {
      const response = await fetch(`${url}/rest/v1/${path}`, { headers });
      if (!response.ok) throw new Error(`Contrôle d'accès indisponible (${response.status}).`);
      return response.json();
    };
    const q = new URLSearchParams({ select: 'id,role,roles,statut,portefeuille_id', auth_user_id: `eq.${user.id}`, limit: '1' });
    const members = await get(`team?${q}`);
    const member = members[0];
    if (!member || !['actif','active'].includes(String(member.statut || 'actif').toLowerCase())) {
      deny('Votre profil collaborateur est absent ou inactif. Contactez un administrateur.'); return;
    }
    const roles = [member.role, ...(Array.isArray(member.roles) ? member.roles : [])]
      .map(x => String(x || '').toLowerCase().replace(/[ -]+/g, '_'));
    if (!roles.includes('super_admin')) {
      if (!member.portefeuille_id) { deny('Aucun cabinet actif n’est associé à votre profil.'); return; }
      const [products, grants, overrides] = await Promise.all([
        get('novacab_platform_software?select=slug,is_active,lifecycle_status,launch_path&slug=eq.ofx-bridge'),
        get(`novacab_cabinet_software_access?select=is_enabled&portefeuille_id=eq.${encodeURIComponent(member.portefeuille_id)}&software_slug=eq.ofx-bridge`),
        get(`novacab_team_software_access?select=is_enabled&team_id=eq.${encodeURIComponent(member.id)}&software_slug=eq.ofx-bridge`)
      ]);
      const launchPath = String(products[0]?.launch_path || '');
      if (products[0]?.is_active !== true || products[0]?.lifecycle_status !== 'available' ||
          !launchPath.startsWith('/') || launchPath.startsWith('//') || grants[0]?.is_enabled !== true) {
        deny('OFX Bridge n’est pas activé pour votre cabinet.'); return;
      }
      if (overrides.length && overrides[0].is_enabled !== true) {
        deny('Votre accès individuel à OFX Bridge a été désactivé.'); return;
      }
    }
    document.documentElement.dataset.ofxAuthorized = 'true';
    const app = document.createElement('script');
    app.type = 'module'; app.crossOrigin = 'anonymous';
    app.src = '/ofx-bridge/assets/index-b17vcjjc.js';
    document.body.appendChild(app);
  }
  run().catch(error => deny(error?.message || 'Impossible de vérifier vos habilitations.'));
})();
