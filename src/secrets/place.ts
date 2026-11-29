/**
 * Builds the Phase 7 props of an area from src/secrets/layout.ts, according to the save.
 * Idempotent: called when the area is built and again whenever a secret changes the world
 * (a relic turns up, a wall opens), it only adds what is missing and never duplicates.
 */
import { TILE } from '../config/balance.ts';
import type { SaveData } from '../game/save.ts';
import { Curio, EchoTarget, GhostSpan, MicroTrigger, ReflectBridge, RelicProp, SecretWall, SettleSteps, Sleeper, Solid, Tripwire, Wisp } from '../sim/secrets.ts';
import type { World } from '../sim/World.ts';
import { calmIn, decorFor, propsFor, WISP_PATHS } from './layout.ts';
import { hasFlag, hasSecret } from './state.ts';

const T = (t: number) => t * TILE + 8;

/** Spec keys already placed in a world (props removed later, like a taken relic, stay counted). */
const placed = new WeakMap<World, Set<string>>();

/** Tiles of the Silent Pond's remembered bridge and of the Broken Bridge's ghost span. */
export const POND_BRIDGE: [number, number][] = [35, 36, 37, 38, 39, 40, 41].map((x) => [x, 34]);
export const GHOST_SPAN: [number, number][] = [35, 36, 37, 38].flatMap((y) => [[52, y], [53, y]] as [number, number][]);
/** The Stilled Stones over the little pond by the waking clearing. */
export const STILL_STEPS: [number, number][] = [39, 40, 41].map((y) => [14, y]);

export function syncSecrets(area: string, world: World, save: SaveData): void {
  let done = placed.get(world);
  if (!done) {
    done = new Set();
    placed.set(world, done);
    placeOnce(area, world, save);
  }
  for (const s of propsFor(area, save)) {
    const key = s.k === 'wall' ? `wall:${s.group}:${s.at}` : `${s.k}:${s.id}`;
    if (done.has(key)) continue;
    if ('when' in s && s.when && !s.when(save)) continue;
    done.add(key);
    const x = T(s.at[0]);
    const y = T(s.at[1]);
    switch (s.k) {
      case 'curio':
        world.addProp(new Curio(x, y, s.id, s.frame, { solid: s.solid, hw: s.hw, hh: s.hh, prompt: s.prompt }));
        break;
      case 'relic':
        world.addProp(new RelicProp(x, y, s.id));
        break;
      case 'wire':
        world.addProp(new Tripwire(x, y, s.size[0] * TILE, s.size[1] * TILE, s.id, s.repeat));
        break;
      case 'target': {
        const t = new EchoTarget(x, y, s.id, s.accepts, s.frame, { solid: s.solid, hw: s.hw, hh: s.hh });
        t.lit = hasFlag(save, `lit:${s.id}`);
        if (s.cool !== undefined) t.coolTime = s.cool;
        world.addProp(t);
        break;
      }
      case 'wall':
        world.addProp(new SecretWall(x, y, s.group, s.style, hasFlag(save, `open:${s.group}`)));
        break;
      case 'micro':
        world.addProp(new MicroTrigger(x, y, s.size[0] * TILE, s.size[1] * TILE, s.id, s.chance, s.cooldown));
        break;
    }
  }
}

/** The pieces that exist once per area build: decor blockers and the special props. */
function placeOnce(area: string, world: World, save: SaveData): void {
  for (const d of decorFor(area, save)) if (d.solid) world.addProp(new Solid(T(d.at[0]), T(d.at[1]), d.solid[0] * TILE, d.solid[1] * TILE));
  if (area === 'grove') {
    const pond = new ReflectBridge(POND_BRIDGE, hasFlag(save, 'pond.held'));
    pond.apply(world);
    world.addProp(pond);
    world.addProp(new Sleeper(T(67.5), T(43)));
    // the Stilled Stones hang over the water until the Rootbound falls
    const steps = new SettleSteps(STILL_STEPS, calmIn('grove', save));
    steps.apply(world);
    world.addProp(steps);
    // the Following Wisp: one of three places, by how many times you have come back to the Grove
    if (save.owned.includes('ember') && !hasSecret(save, 'sec:grove.wisp')) {
      const visits = save.world.visits.grove ?? 0;
      const path = WISP_PATHS[visits % WISP_PATHS.length];
      // the meadow wisp needs the brambles gone; otherwise it waits in the ember clearing
      const use = path === WISP_PATHS[1] && !save.puzzles.includes('bramble') ? WISP_PATHS[0] : path;
      world.addProp(new Wisp(use.map(([tx, ty]) => ({ x: T(tx), y: T(ty) }))));
    }
  }
  if (area === 'crossing') {
    const span = new GhostSpan(GHOST_SPAN, hasFlag(save, 'span.held'));
    span.apply(world);
    world.addProp(span);
  }
}
