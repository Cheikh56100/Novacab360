import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const sql = fs.readFileSync('supabase/migrations/20270114_process_platform_owner_space.sql', 'utf8');
const firstOwner = fs.readFileSync('supabase/process_platform_first_owner.sql', 'utf8');

test('la migration ne modifie aucune table partagée et ne crée aucune policy', () => {
  assert.doesNotMatch(sql, /alter\s+table\s+public\.(clients|team|portefeuilles|tax_declarations)\b/i);
  assert.doesNotMatch(sql, /create\s+policy|drop\s+policy/i);
  assert.doesNotMatch(sql, /create\s+or\s+replace\s+function\s+public\.(?!process_platform_|process_is_platform_owner)/i);
});

test('toutes les fonctions privilégiées utilisent SECURITY DEFINER et search_path verrouillé', () => {
  const functions = [...sql.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)[\s\S]*?\$\$;/gi)];
  assert.ok(functions.length >= 8);
  for (const match of functions) {
    const block = match[0];
    assert.match(block, /security\s+definer/i, `${match[1]} doit être SECURITY DEFINER`);
    assert.match(block, /set\s+search_path\s*=\s*public\s*,\s*pg_temp/i, `${match[1]} doit fixer search_path`);
  }
});

test('les privilèges PUBLIC et anon sont révoqués pour les fonctions exposées', () => {
  assert.match(sql, /revoke\s+all\s+on\s+function\s+public\.process_is_platform_owner\(\)\s+from\s+public\s*,\s*anon/i);
  for (const name of ['process_platform_open', 'process_platform_list_cabinets', 'process_platform_list_users', 'process_platform_integrity_checks', 'process_platform_health', 'process_platform_audit_list']) {
    assert.match(sql, new RegExp(`revoke\\s+all\\s+on\\s+function\\s+public\\.${name}\\(`, 'i'));
  }
  assert.match(sql, /grant\s+execute\s+on\s+function\s+public\.process_is_platform_owner\(\)\s+to\s+authenticated/i);
});

test('les écritures applicatives se limitent au journal et au script manuel du premier propriétaire', () => {
  const inserts = [...sql.matchAll(/insert\s+into\s+public\.([a-z0-9_]+)/gi)].map(match => match[1]);
  assert.ok(inserts.length > 0);
  assert.ok(inserts.every(name => name === 'process_platform_audit_log'));
  assert.match(firstOwner, /insert\s+into\s+public\.process_platform_owners/i);
  assert.match(firstOwner, /00000000-0000-0000-0000-000000000000/);
  assert.doesNotMatch(sql, /insert\s+into\s+public\.process_platform_owners/i);
});
