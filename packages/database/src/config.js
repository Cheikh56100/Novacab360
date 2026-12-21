// Clé publishable publique active du projet NOVACAB. Ne jamais placer de clé secret/service_role ici.
export const DEFAULT_SUPABASE_URL = 'https://ybewryneaksqhtlagvxk.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_eir6A1mI_Cdqv-spqCSmRQ_-mGf_KLa';
export const DEFAULT_SUPABASE_ANON_KEY = DEFAULT_SUPABASE_PUBLISHABLE_KEY; // alias de compatibilité

export function resolveNovacabSupabaseConfig(env = {}) {
  const envUrl = String(env.VITE_SUPABASE_URL || '').trim();
  const envKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();
  const isPlaceholderUrl = !envUrl || /your[_-]?project\.supabase\.co|VOTRE[_-]?PROJET/i.test(envUrl);
  const isPlaceholderKey = !envKey || /^(YOUR[_-]?(ANON|PUBLISHABLE)[_-]?KEY|VOTRE_CLE)$/i.test(envKey);
  const url = (isPlaceholderUrl ? DEFAULT_SUPABASE_URL : envUrl).replace(/\/$/, '');
  const anonKey = isPlaceholderKey ? DEFAULT_SUPABASE_PUBLISHABLE_KEY : envKey;
  return { url, anonKey, publishableKey: anonKey, isConfigured: Boolean(url && anonKey) };
}

