/**
 * Puts the story into an area according to the save: where Lyra stands, Orren at the Forge,
 * which Echo Memories glow, and what the Chapter One choice left in the Refuge.
 * Called once when an area is built; Phaser-free so tests can check every placement.
 */
import type { SaveData } from '../game/save.ts';
import { Villager } from '../sim/refuge.ts';
import { Keepsake, MemoryEcho, StoryNpc } from '../sim/story.ts';
import type { World } from '../sim/World.ts';
import { MEMORIES, type MemoryDef } from './script.ts';

const T = (t: number) => t * 16 + 8;

/** Where Lyra waits in each area, if she is there at all. */
export function lyraSpot(area: string, save: SaveData): [number, number] | null {
  const met = save.story.met.includes('lyra');
  if (area === 'grove') {
    if (!met) return null;
    if (!save.encounters.includes('meadow')) return [12, 18];
    if (save.encounters.includes('hollow') && !save.story.seen.includes('talk:lyra.hollow')) return [40, 17];
    return null;
  }
  if (area === 'crossing') return save.story.seen.includes('scene:ruins') ? [34, 45] : null;
  if (area === 'refuge') return [31, 21];
  return null;
}

export function memoryAvailable(m: MemoryDef, save: SaveData): boolean {
  if (m.after?.boss && !save.bosses.includes(m.after.boss)) return false;
  if (m.after?.encounter && !save.encounters.includes(m.after.encounter)) return false;
  if (m.after?.flag && !save.world.flags.includes(m.after.flag)) return false;
  return true;
}

/** Adds the memory crystals that became available since the area was built (a flag set mid-visit). */
export function syncMemories(areaId: string, world: World, save: SaveData): void {
  for (const m of MEMORIES) {
    if (m.area !== areaId || m.noCrystal || !memoryAvailable(m, save)) continue;
    if (world.props.some((p) => p instanceof MemoryEcho && p.memory === m.id)) continue;
    world.addProp(new MemoryEcho(T(m.at[0]), T(m.at[1]), m.id, save.story.memories.includes(m.id)));
  }
}

export function placeStory(areaId: string, world: World, save: SaveData): void {
  const lyra = lyraSpot(areaId, save);
  if (lyra) {
    const npc = new StoryNpc(T(lyra[0]), T(lyra[1]), 'lyra');
    // in the Refuge she spends her time between her spot and the small crystal she watches
    if (areaId === 'refuge') npc.route = [
      { x: T(lyra[0]), y: T(lyra[1]), wait: 7 },
      { x: T(28.4), y: T(21.6), wait: 5, face: 1 },
    ];
    world.addProp(npc);
  }
  if (areaId === 'refuge') {
    // Orren keeps the Forge; Oda, his apprentice, works a few steps away
    for (const p of world.props) if (p instanceof Villager && p.who === 'smith') p.removed = true;
    world.addProp(new StoryNpc(T(14), T(16), 'orren'));
    world.addProp(new Villager(T(12), T(19), 'smith', 10));
    // daily routines: Wren between the table and her map board, Ilse between the Archive and her bench
    for (const v of world.props) {
      if (!(v instanceof Villager)) continue;
      if (v.who === 'carto') v.route = [
        { x: T(37), y: T(17), wait: 6, face: 1 },
        { x: T(34), y: T(15.2), wait: 5, face: -1 },
      ];
      if (v.who === 'scribe') v.route = [
        { x: T(35.5), y: T(10.6), wait: 6, face: 1 },
        { x: T(31), y: T(13), wait: 7, face: -1 },
      ];
    }
    const choice = save.story.choices.memory;
    if (choice === 'keep') world.addProp(new Keepsake(T(27), T(24), 'lantern'));
    if (choice === 'seal') world.addProp(new Keepsake(T(22), T(26), 'lectern'));
  }
  syncMemories(areaId, world, save);
}

/** A memory that plays by itself right now (boss memories, the first time). */
export function pendingAutoMemory(areaId: string, save: SaveData): MemoryDef | null {
  return MEMORIES.find((m) => m.auto && m.area === areaId && memoryAvailable(m, save) && !save.story.memories.includes(m.id)) ?? null;
}
