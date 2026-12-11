// Valeurs publiques historiques conservées pour compatibilité des déploiements existants.
// Les variables d'environnement restent prioritaires. Ne jamais placer de clé service_role ici.
export const DEFAULT_SUPABASE_URL = 'https://ybewryneaksqhtlagvxk.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InliZXdyeW5lYWtzcWh0bGFndnhrIiwiaWF0IjoxNzg2Nzg5Njk2LCJleHAiOjIxMDIzNjU2OTZ9.13uLZry9ivPwFZSJy7a362SSvr6U1HIl_WjkbJO93PY';

export function resolveNovacabSupabaseConfig(env = {}) {
  const envUrl = String(env.VITE_SUPABASE_URL || '').trim();
  const envKey = String(env.VITE_SUPABASE_ANON_KEY || '').trim();
  const isPlaceholderUrl = !envUrl || /your[_-]?project\.supabase\.co|VOTRE[_-]?PROJET/i.test(envUrl);
  const isPlaceholderKey = !envKey || /^(YOUR[_-]?ANON[_-]?KEY|VOTRE_CLE)$/i.test(envKey);
  const url = (isPlaceholderUrl ? DEFAULT_SUPABASE_URL : envUrl).replace(/\/$/, '');
  const anonKey = isPlaceholderKey ? DEFAULT_SUPABASE_ANON_KEY : envKey;
  return { url, anonKey, isConfigured: Boolean(url && anonKey) };
}

