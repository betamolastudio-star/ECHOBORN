// Fusion balance audit (Phase 5): scores every ordered fusion on what it does per cast and
// per resonance, then flags outliers against the median. Deterministic (uses profile.ts).
// Usage: node tools/fusion-audit.ts [--json]
import { allFusions, fusionCost } from '../src/sim/echo/data.ts';
import { profileFusion } from '../src/sim/echo/profile.ts';

export interface AuditRow {
  id: string;
  name: string;
  cost: number;
  cd: number;
  damage: number;
  control: number;
  mobility: number;
  reach: number;
  defense: number;
  /** One number for "how much it does": damage, plus control and defense, plus some value for movement. */
  value: number;
  /** value per 10 resonance */
  efficiency: number;
}

export function audit(): AuditRow[] {
  return allFusions().map((f) => {
    const p = profileFusion(f.carrier, f.infusion);
    const value = p.damage + p.control * 2 + p.defense * 3 + Math.min(p.mobility, 60) * 0.12;
    const cost = fusionCost(f.carrier, f.infusion, 0.5);
    return { id: `${f.carrier}>${f.infusion}`, name: f.name, cost, cd: p.cooldown, damage: p.damage, control: p.control, mobility: p.mobility, reach: p.reach, defense: p.defense, value: Math.round(value * 10) / 10, efficiency: Math.round((value / cost) * 100) / 10 };
  });
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

if (process.argv[1]?.endsWith('fusion-audit.ts')) {
  const rows = audit();
  const med = median(rows.map((r) => r.efficiency));
  const weak = rows.filter((r) => r.efficiency < med * 0.45).sort((a, b) => a.efficiency - b.efficiency);
  const strong = rows.filter((r) => r.efficiency > med * 2.2).sort((a, b) => b.efficiency - a.efficiency);
  if (process.argv.includes('--json')) console.log(JSON.stringify({ med, weak, strong, rows }, null, 1));
  else {
    console.log(`median efficiency ${med} (value per 10 resonance)`);
    console.log('WEAK (< 45% of median):');
    for (const r of weak) console.log(`  ${r.id.padEnd(16)} ${r.name.padEnd(22)} eff ${r.efficiency}  dmg ${r.damage} ctl ${r.control} mob ${r.mobility} def ${r.defense} cost ${r.cost}`);
    console.log('STRONG (> 220% of median):');
    for (const r of strong) console.log(`  ${r.id.padEnd(16)} ${r.name.padEnd(22)} eff ${r.efficiency}  dmg ${r.damage} ctl ${r.control} mob ${r.mobility} def ${r.defense} cost ${r.cost}`);
    const sorted = [...rows].sort((a, b) => b.efficiency - a.efficiency);
    console.log('TOP 5:', sorted.slice(0, 5).map((r) => `${r.id}=${r.efficiency}`).join(', '));
    console.log('BOTTOM 5:', sorted.slice(-5).map((r) => `${r.id}=${r.efficiency}`).join(', '));
  }
}
