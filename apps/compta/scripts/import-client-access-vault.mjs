import fs from 'node:fs';

const required = ['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_ACCESS_TOKEN','NOVACAB_PORTEFEUILLE_ID'];
for (const key of required) if (!process.env[key]) throw new Error(`Variable manquante : ${key}`);
const payload = JSON.parse(fs.readFileSync(new URL('./import-coffres-sans-mots-de-passe.json', import.meta.url), 'utf8'));
const response = await fetch(`${process.env.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/client-access-vault`, {
  method: 'POST',
  headers: { 'Content-Type':'application/json', 'apikey':process.env.SUPABASE_ANON_KEY, 'Authorization':`Bearer ${process.env.SUPABASE_ACCESS_TOKEN}` },
  body: JSON.stringify({ action:'bulk_import_excel', portefeuille_id:process.env.NOVACAB_PORTEFEUILLE_ID, clients:payload.clients }),
});
const result = await response.json().catch(()=>({}));
if (!response.ok || result.error) throw new Error(result.error || `Import refusé (${response.status})`);
console.log(JSON.stringify(result,null,2));
