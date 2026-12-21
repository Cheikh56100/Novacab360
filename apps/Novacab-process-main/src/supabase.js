import { createClient } from '@supabase/supabase-js';

// Les deux applications utilisent le même projet Supabase que le Novacab historique.
// Les variables d'environnement du déploiement restent prioritaires.
const DEFAULT_SUPABASE_URL = 'https://ybewryneaksqhtlagvxk.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_eir6A1mI_Cdqv-spqCSmRQ_-mGf_KLa';
const envUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const envKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const isPlaceholderUrl = !envUrl || /your[_-]?project\.supabase\.co|VOTRE_PROJET/i.test(envUrl);
const isPlaceholderKey = !envKey || /^(YOUR[_-]?(ANON|PUBLISHABLE)[_-]?KEY|VOTRE_CLE)$/i.test(envKey);
const url = (isPlaceholderUrl ? DEFAULT_SUPABASE_URL : envUrl).replace(/\/$/, '');
const anonKey = isPlaceholderKey ? DEFAULT_SUPABASE_PUBLISHABLE_KEY : envKey;
export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
