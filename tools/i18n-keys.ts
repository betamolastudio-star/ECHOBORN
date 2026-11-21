// Lists every string the game shows, and which ones the Italian catalogue misses.
// Usage: node tools/i18n-keys.ts [--missing] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { catalogue } from '../src/i18n/index.ts';
import { ECHOES, allFusions } from '../src/sim/echo/data.ts';
import { UPGRADES } from '../src/sim/upgrades.ts';

const LITERAL = /\b[LN]\('((?:[^'\\\n]|\\.)*)'/g;

/** Every literal passed to L() or N() in the sources. */
export function sourceKeys(dir = 'src'): Set<string> {
  const keys = new Set<string>();
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.ts') && !p.endsWith(path.join('i18n', 'it.ts'))) {
        const s = fs.readFileSync(p, 'utf8');
        for (const m of s.matchAll(LITERAL)) keys.add(m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
      }
    }
  };
  walk(dir);
  return keys;
}

/** Strings that live in data tables (echoes, the 56 fusions, upgrades). */
export function dataKeys(): Set<string> {
  const keys = new Set<string>();
  for (const e of Object.values(ECHOES)) for (const k of [e.name, e.carrierText, e.infusionText, e.worldText, e.lore]) keys.add(k);
  for (const f of allFusions()) {
    keys.add(f.name);
    keys.add(f.text);
  }
  for (const u of Object.values(UPGRADES)) for (const k of [u.name, u.text, u.source]) keys.add(k);
  return keys;
}

if (process.argv[1]?.endsWith('i18n-keys.ts')) {
  const all = new Set([...sourceKeys(), ...dataKeys()]);
  const it = catalogue('it');
  const missing = [...all].filter((k) => !(k in it));
  const unused = Object.keys(it).filter((k) => !all.has(k));
  if (process.argv.includes('--json')) console.log(JSON.stringify(missing, null, 0));
  else {
    console.log(`keys ${all.size}, translated ${all.size - missing.length}, missing ${missing.length}, unused ${unused.length}`);
    if (process.argv.includes('--missing')) for (const k of missing) console.log(k);
    if (process.argv.includes('--unused')) for (const k of unused) console.log('UNUSED', k);
  }
}
