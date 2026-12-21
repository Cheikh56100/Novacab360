import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveNovacabSupabaseConfig } from '../src/config.js';
test('les variables d’environnement ont priorité sur les valeurs historiques',()=>{const c=resolveNovacabSupabaseConfig({VITE_SUPABASE_URL:'https://example.supabase.co/',VITE_SUPABASE_ANON_KEY:'public-key'});assert.equal(c.url,'https://example.supabase.co');assert.equal(c.anonKey,'public-key');assert.equal(c.isConfigured,true);});
test('les valeurs de démonstration sont remplacées par les valeurs historiques',()=>{const c=resolveNovacabSupabaseConfig({VITE_SUPABASE_URL:'https://VOTRE-PROJET.supabase.co',VITE_SUPABASE_ANON_KEY:'VOTRE_CLE'});assert.equal(c.url,'https://ybewryneaksqhtlagvxk.supabase.co');assert.ok(c.anonKey);});

test('la clé publishable explicite est prioritaire sur la clé anon historique',()=>{const c=resolveNovacabSupabaseConfig({VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',VITE_SUPABASE_ANON_KEY:'legacy-anon'});assert.equal(c.anonKey,'sb_publishable_test');assert.equal(c.publishableKey,'sb_publishable_test');});
