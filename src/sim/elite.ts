import { N } from '../i18n/mark.ts';
import { ENEMY_FACTORY, type Enemy } from './enemies.ts';
import { Hazard } from './hazards.ts';
import type { World } from './World.ts';

/**
 * Expedition elites: an ordinary enemy made tougher, larger and given one readable trait.
 * They reuse every existing behaviour, so an elite Thudhorn still charges in straight
 * lines: the trait only adds a twist the player can see (aura colour) and plan for.
 */
export type EliteTrait = 'shielded' | 'hasty' | 'splitting' | 'vengeful';

export const ELITE_NAMES: Record<EliteTrait, string> = {
  shielded: N('Shielded'),
  hasty: N('Hasty'),
  splitting: N('Splitting'),
  vengeful: N('Vengeful'),
};

export const ELITE_TINT: Record<EliteTrait, number> = {
  shielded: 0xe8cf7e,
  hasty: 0x7fd8ff,
  splitting: 0x8fcf5a,
  vengeful: 0xff7070,
};

export function makeElite(en: Enemy, trait: EliteTrait, hpMul = 2.5): Enemy {
  en.elite = trait;
  en.maxHp = Math.round(en.maxHp * hpMul);
  en.hp = en.maxHp;
  en.knockResist = Math.min(0.9, en.knockResist + 0.3);
  if (trait === 'shielded') en.eliteShield = Math.round(en.maxHp * 0.3);
  if (trait === 'hasty') en.speedMul = 1.35;
  if (trait === 'splitting')
    en.onDeathExtra = (world: World) => {
      for (const a of [-0.8, 0.8]) {
        const x = en.x + Math.cos(a) * 14;
        const y = en.y + Math.sin(a) * 14;
        const at = world.findFreeNear(x, y, 5);
        if (!at) continue;
        const s = ENEMY_FACTORY.s(at.x, at.y);
        s.encounter = en.encounter;
        world.addEnemy(s);
        world.fx.push({ t: 'spawn', x: at.x, y: at.y });
      }
    };
  if (trait === 'vengeful')
    en.onDeathExtra = (world: World) => {
      // a last, telegraphed ring: step out before it closes
      world.addEffect(new Hazard({ x: en.x, y: en.y, shape: { k: 'circle', r: 34 }, warn: 0.9, active: 0.15, dmg: 1, knock: 160, style: 'resonance' }));
    };
  return en;
}
