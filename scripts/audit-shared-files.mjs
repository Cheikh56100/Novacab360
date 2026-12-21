import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

async function walk(dir, base = dir, out = new Map()) {
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", "dist"].includes(ent.name)) continue;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) await walk(abs, base, out);
    else { const rel = path.relative(base, abs).split(path.sep).join("/"); const buf = await readFile(abs); out.set(rel, createHash("sha256").update(buf).digest("hex")); }
  }
  return out;
}
const [a,b] = await Promise.all([walk("apps/Novacab-process-main"), walk("apps/Novacab-compta-main")]);
const common = [...a.keys()].filter(k => b.has(k)).sort();
const same = common.filter(k => a.get(k) === b.get(k));
const diff = common.filter(k => a.get(k) !== b.get(k));
console.log(JSON.stringify({ processFiles:a.size, comptaFiles:b.size, commonPaths:common.length, identical:same.length, divergent:diff.length, divergentPaths:diff }, null, 2));
