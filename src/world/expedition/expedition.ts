import { TILE } from '../../config/balance.ts';
import { MODES } from '../../game/meta.ts';
import type { SaveData } from '../../game/save.ts';
import { N } from '../../i18n/mark.ts';
import type { EchoId } from '../../sim/echo/types.ts';
import { Gate, Pickup, Sign } from '../../sim/props.ts';
import { CrackedWall, enableResidue, ResidueLock, ResidueSocket } from '../../sim/residue.ts';
import { Altar, RunPortal } from '../../sim/runProps.ts';
import { TileMap } from '../../sim/TileMap.ts';
import { World } from '../../sim/World.ts';
import { EncounterRun, resetAfterDeath, type Area, type EncounterDef } from '../area.ts';
import { applyLoadout } from '../grove.ts';
import { generate, roomAt, type ExpeditionLayout, type PlacedRoom } from './gen.ts';
import type { ExpeditionPlan } from './plan.ts';
import { ROOM_H, ROOM_W } from './rooms.ts';

/** Everything a run tracks for its results screen and challenges. */
export interface RunState {
  id: number;
  plan: ExpeditionPlan;
  startT: number;
  elites: number;
  risky: number;
  fragments: number;
  hits: number;
  fusions: Set<string>;
  /** One second chance per run: the first fall sends you back to the room's door. */
  resolve: number;
  checkpoint: { x: number; y: number };
  fork: 'L' | 'R' | null;
  secret: boolean;
  finished: boolean;
}

export interface ExpeditionArea extends Area {
  plan: ExpeditionPlan;
  layout: ExpeditionLayout;
  run: RunState;
  /** Run modifiers offered at the reward altar; Surge echoes offered at the surge altar. */
  offers: string[];
  surgeOffer: [EchoId, EchoId] | null;
  roomIndexAt(x: number, y: number): number;
}

const ELITE_BOSS: Record<string, string> = { h: N('Riftborn Thudhorn'), w: N('Riftborn Warden'), t: N('Riftborn Sentinel'), m: N('Riftborn Phasemoth'), e: N('Riftborn Emberling'), s: N('Riftborn Skitterling') };

export function createExpedition(save: SaveData, plan: ExpeditionPlan, runId: number): ExpeditionArea {
  const layout = generate(plan);
  const map = new TileMap(layout.rows);
  const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  const arrival = layout.markers.find((m) => m.ch === 'n')!;
  const start = T(arrival.tx + 0.5, arrival.ty);
  const world = new World(map, start.x, start.y, plan.seed);
  // Echo Surge leaves your own echoes at home: a borrowed pair for this run only
  if (plan.mode === 'surge' && layout.surgeStart) {
    for (const u of save.upgrades) world.player.grantUpgrade(u);
    world.player.setMeta(save.unlocks);
    for (const id of layout.surgeStart) world.player.grantEcho(id as EchoId);
    world.player.slots = [layout.surgeStart[0] as EchoId, layout.surgeStart[1] as EchoId];
    world.player.hp = world.player.maxHp;
  } else applyLoadout(world, save);
  if (plan.premod) world.player.addMod(plan.premod);
  if (plan.challenge) world.player.resonance = world.player.resMax;
  enableResidue(world);

  const run: RunState = { id: runId, plan, startT: 0, elites: 0, risky: 0, fragments: 0, hits: 0, fusions: new Set(), resolve: 1, checkpoint: start, fork: null, secret: false, finished: false };
  const portal: { p: RunPortal | null } = { p: null };
  const vaults = new Set<string>();

  // markers -> props
  for (const m of layout.markers) {
    const p = T(m.tx, m.ty);
    const room = layout.rooms[m.room];
    switch (m.ch) {
      case 'A':
        world.addProp(new Altar(p.x, p.y, room.role === 'reward' ? 'mods' : plan.mode === 'surge' ? 'surge' : 'heal'));
        break;
      case 'M':
        world.addPickup(new Pickup(p.x, p.y, 'fragment', null));
        break;
      case 'H':
        world.addPickup(new Pickup(p.x, p.y, 'fragment', null));
        break;
      case 'K':
        world.addProp(new CrackedWall(p.x, p.y));
        break;
      case 'U':
        world.addProp(new ResidueSocket(p.x, p.y, `vault:${m.room}`));
        vaults.add(`vault:${m.room}`);
        break;
      case 'V':
        world.addProp(new Gate(p.x, p.y, `vault:${m.room}`, 'rift', false));
        break;
      case 'I':
        world.addProp(new Sign(p.x, p.y, MODES[plan.mode].objective));
        break;
      case 'Z':
        if (!portal.p) {
          const other = layout.markers.find((q) => q.ch === 'Z' && q !== m);
          const cx = other ? (p.x + T(other.tx, other.ty).x) / 2 : p.x;
          portal.p = new RunPortal(cx, p.y + 4);
          world.addProp(portal.p);
        }
        break;
    }
  }
  for (const g of vaults) world.addProp(new ResidueLock(g));
  // room locks and fork gates
  for (const d of layout.doors) {
    const p = T(d.tx, d.ty);
    world.addProp(new Gate(p.x, p.y, `lock:${d.room}`, 'vines', true));
  }
  for (const f of layout.forkGates) {
    const p = T(f.tx, f.ty);
    world.addProp(new Gate(p.x, p.y, `fork:${f.side}`, 'rift', true));
  }

  // encounters: one per room with waves
  const defs: EncounterDef[] = layout.rooms
    .filter((r) => r.waves.length > 0 && r.waves.some((w) => w.length > 0))
    .map((r) => ({
      id: `x:${r.index}`,
      area: [r.x0 + 1, r.y0 + 1, r.x0 + ROOM_W - 3, r.y0 + ROOM_H - 3] as [number, number, number, number],
      waves: r.waves.filter((w) => w.length > 0),
      lock: `lock:${r.index}`,
      hpMul: plan.challenge ? 1.3 : 1,
      eliteBoss: r.role === 'finale' ? ELITE_BOSS[r.waves.flat().find((s) => s.elite)?.k ?? 'h'] : undefined,
    }));
  const encounters = defs.map((d) => new EncounterRun(d, false));
  const encOf = (r: PlacedRoom) => encounters.find((e) => e.def.id === `x:${r.index}`) ?? null;
  const finale = layout.rooms.find((r) => r.role === 'finale')!;
  const solved = new Set<string>();

  let lastFusion: string | null = null;
  let lastFusionT = -9;
  const eliteHp = new Map<number, number>();
  const entered = new Set<number>();

  world.script = (wd) => {
    if (run.startT === 0) run.startT = wd.time || 0.0001;
    for (const enc of encounters) enc.update(wd);
    for (const e of wd.events) {
      if (e.t === 'cast' && e.infusion) {
        lastFusion = `${e.carrier}>${e.infusion}`;
        lastFusionT = wd.time;
        run.fusions.add(lastFusion);
      } else if (e.t === 'cast') run.fusions.add(e.carrier);
      else if (e.t === 'playerHurt') run.hits++;
      else if (e.t === 'fragment') run.fragments++;
      else if (e.t === 'secretFound') run.secret = true;
      else if (e.t === 'enemyKilled' && e.elite) run.elites++;
      else if (e.t === 'puzzleSolved' && e.id.startsWith('vault:') && !solved.has(e.id)) {
        solved.add(e.id);
        for (const g of wd.props) if (g instanceof Gate && g.group === e.id) g.setOpen(wd, true);
      }
    }
    // the "Twofold" challenge: which fusions hurt each elite
    for (const en of wd.enemies) {
      if (!en.elite || en.dead) continue;
      const prev = eliteHp.get(en.id) ?? en.hp;
      if (en.hp < prev && lastFusion && wd.time - lastFusionT < 1.2) en.fusionHits.add(lastFusion);
      eliteHp.set(en.id, en.hp);
    }
    // entering a room: a checkpoint for the second chance, and the fork choice
    const p = wd.player;
    const room = roomAt(layout, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
    if (room && !entered.has(room.index) && p.y < (room.y0 + ROOM_H - 2) * TILE) {
      entered.add(room.index);
      run.checkpoint = T(room.x0 + 9.5, room.y0 + ROOM_H - 2);
      if ((room.role === 'forkSafe' || room.role === 'forkRisky') && !run.fork) {
        run.fork = room.x0 < 20 ? 'L' : 'R';
        if (room.role === 'forkRisky') run.risky = 1;
        const other = run.fork === 'L' ? 'fork:R' : 'fork:L';
        for (const g of wd.props) if (g instanceof Gate && g.group === other) g.setOpen(wd, false);
      }
    }
    // the portal opens once the finale is won (and its vault, if any, is open)
    const fin = encOf(finale);
    const vaultOk = !vaults.has(`vault:${finale.index}`) || solved.has(`vault:${finale.index}`);
    if (portal.p && !portal.p.open && (!fin || fin.state === 'done') && vaultOk) {
      portal.p.open = true;
      wd.fx.push({ t: 'rift', x: portal.p.x, y: portal.p.y });
      wd.sfx('rift');
    }
    wd.objective = objectiveFor(wd, layout, encounters, run, portal.p, vaults, solved);
  };

  return {
    id: 'expedition',
    name: MODES[plan.mode].name,
    music: 'expedition',
    world,
    start,
    arrivals: {},
    encounters,
    plan,
    layout,
    run,
    offers: layout.offers,
    surgeOffer: layout.surgeOffer as [EchoId, EchoId] | null,
    roomIndexAt: (x, y) => roomAt(layout, Math.floor(x / TILE), Math.floor(y / TILE))?.index ?? -1,
    onPlayerDied() {
      resetAfterDeath(world, encounters);
    },
    hint: (wd) => expeditionHint(wd, layout),
  };
}

function objectiveFor(w: World, layout: ExpeditionLayout, encs: EncounterRun[], run: RunState, portal: RunPortal | null, vaults: Set<string>, solved: Set<string>): NonNullable<World['objective']> {
  const T = (tx: number, ty: number) => ({ x: tx * TILE + 8, y: ty * TILE + 8 });
  const p = w.player;
  const room = roomAt(layout, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
  const total = layout.rooms.length;
  const params = { n: room ? room.index + 1 : 0, total };
  const next = (r: PlacedRoom) => {
    const up = layout.rooms.find((q) => q.y0 < r.y0 && (q.role !== 'forkSafe' && q.role !== 'forkRisky' ? true : !run.fork || (run.fork === 'L') === q.x0 < 20) && q.y0 === Math.max(...layout.rooms.filter((z) => z.y0 < r.y0).map((z) => z.y0)));
    return up ? T(up.x0 + 9.5, up.y0 + ROOM_H - 1) : T(r.x0 + 9.5, r.y0);
  };
  if (!room) return { text: N('Follow the path north'), ...T(p.x / TILE, p.y / TILE - 4), params };
  const enc = encs.find((e) => e.def.id === `x:${room.index}`);
  if (enc && (enc.state === 'active' || enc.state === 'between')) return { text: room.role === 'finale' ? N('Defeat the guardian') : N('Clear the room ({n}/{total})'), x: p.x, y: p.y, params };
  if (room.role === 'zone1' && !run.fork) return { text: N('Choose a path: the left or the right branch'), ...next(room), params };
  if (room.role === 'reward' && w.props.some((pr) => pr instanceof Altar && !pr.used && pr.variant === 'mods')) {
    const a = w.props.find((pr) => pr instanceof Altar && !pr.used)!;
    return { text: N('Take a reward from the altar'), x: a.x, y: a.y, params };
  }
  if (room.role === 'finale') {
    const v = `vault:${room.index}`;
    if (vaults.has(v) && !solved.has(v)) return { text: N('Fix a residue on both sockets to open the vault'), x: p.x, y: p.y - 40, params };
    if (portal?.open) return { text: N('Step into the portal'), x: portal.x, y: portal.y, params };
  }
  void run;
  return { text: N('Go north ({n}/{total})'), ...next(room), params };
}

function expeditionHint(w: World, layout: ExpeditionLayout): string | null {
  const p = w.player;
  const room = roomAt(layout, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
  if (!room) return null;
  if (w.props.some((pr) => pr instanceof ResidueSocket && Math.hypot(pr.x - p.x, pr.y - p.y) < 60)) {
    if (!p.owned.has('anchor')) return N('These sockets want a fixed residue. Anchor could hold one.');
    return N('Leave a residue on a socket (an Ember lands a cinder, Blink leaves a rift), then chain it with Anchor to fix it. Both sockets at once open the vault.');
  }
  if (w.props.some((pr) => pr instanceof CrackedWall && !pr.broken && Math.hypot(pr.x - p.x, pr.y - p.y) < 40)) return N('This wall is cracked. A Pulse, or a residue burst, would break it.');
  return null;
}
