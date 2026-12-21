import { createClient } from '@supabase/supabase-js';
import { resolveNovacabSupabaseConfig } from './config.js';
export { DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY, DEFAULT_SUPABASE_PUBLISHABLE_KEY, resolveNovacabSupabaseConfig } from './config.js';

export function createNovacabSupabaseClient({ env = {}, clientFactory = createClient } = {}) {
  const config = resolveNovacabSupabaseConfig(env);
  const client = clientFactory(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return { ...config, supabase: client };
}
