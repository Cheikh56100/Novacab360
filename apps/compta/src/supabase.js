import { createNovacabSupabaseClient } from '@novacab/database';

const { isConfigured, supabase } = createNovacabSupabaseClient({ env: import.meta.env || {} });
export const isSupabaseConfigured = isConfigured;
export { supabase };
