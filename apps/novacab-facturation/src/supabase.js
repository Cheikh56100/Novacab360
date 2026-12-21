import { createNovacabSupabaseClient } from '@novacab/database';

const { supabase } = createNovacabSupabaseClient({ env: import.meta.env });
export { supabase };
