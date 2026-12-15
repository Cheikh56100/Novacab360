import { createClient } from '@supabase/supabase-js';

// Les deux applications utilisent le même projet Supabase que le Novacab historique.
// Les variables d'environnement du déploiement restent prioritaires.
const DEFAULT_SUPABASE_URL = 'https://ybewryneaksqhtlagvxk.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InliZXdyeW5lYWtzcWh0bGFndnhrIiwiaWF0IjoxNzg2Nzg5Njk2LCJleHAiOjIxMDIzNjU2OTZ9.13uLZry9ivPwFZSJy7a362SSvr6U1HIl_WjkbJO93PY';
const envUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const isPlaceholderUrl = !envUrl || /your[_-]?project\.supabase\.co|VOTRE_PROJET/i.test(envUrl);
const isPlaceholderKey = !envKey || /^(YOUR[_-]?ANON[_-]?KEY|VOTRE_CLE)$/i.test(envKey);
const url = (isPlaceholderUrl ? DEFAULT_SUPABASE_URL : envUrl).replace(/\/$/, '');
const anonKey = isPlaceholderKey ? DEFAULT_SUPABASE_ANON_KEY : envKey;
export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
