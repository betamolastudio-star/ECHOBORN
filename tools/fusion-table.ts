// Generates the 56-fusion table in docs/ECHO_SYSTEM.md from the real engine data and
// deterministic profiling. Usage: node tools/fusion-table.ts
import fs from 'node:fs';
import { allFusions, ECHOES } from '../src/sim/echo/data.ts';
import { PAIR_OVERRIDES } from '../src/sim/echo/caster.ts';
import { profileFusion } from '../src/sim/echo/profile.ts';

const ROLE: Record<string, string> = { damage: 'Danno', control: 'Controllo', mobility: 'Mobilità', defense: 'Difesa', utility: 'Utilità' };
const rows = allFusions().map((f, i) => {
  const p = profileFusion(f.carrier, f.infusion);
  const strengths = [
    p.damage >= 6 ? `danno ${p.damage}` : '',
    p.control >= 4 ? `controllo ${p.control}s` : '',
    p.mobility >= 40 ? `sposta di ${p.mobility}px` : '',
    p.defense ? 'ferma proiettili' : '',
  ].filter(Boolean);
  const key = `${f.carrier}>${f.infusion}`;
  return `| ${i + 1} | ${ECHOES[f.carrier].name} | ${ECHOES[f.infusion].name} | **${f.name}**${PAIR_OVERRIDES[key] ? ' ✱' : ''} | ${f.text} | ${ROLE[f.role]}${strengths.length ? ` (${strengths.join(', ')})` : ''} | ${p.damage} / ${p.control} / ${p.mobility} / ${p.defense} | ${p.cost} / ${p.cooldown}s | ✔ |`;
});

const table = [
  '| # | Primario | Secondario | Nome | Comportamento | Uso tattico (misurato) | Danno / Controllo (s) / Mobilità (px) / Difesa | Costo / Cooldown | Test |',
  '|---|---|---|---|---|---|---|---|---|',
  ...rows,
].join('\n');

const path = 'docs/ECHO_SYSTEM.md';
const doc = fs.readFileSync(path, 'utf8');
const start = '<!-- fusion-table:start -->';
const end = '<!-- fusion-table:end -->';
const next = doc.slice(0, doc.indexOf(start) + start.length) + '\n' + table + '\n' + doc.slice(doc.indexOf(end));
fs.writeFileSync(path, next);
console.log('fusion table written:', rows.length, 'rows');
