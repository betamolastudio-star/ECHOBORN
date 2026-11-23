/**
 * Story props in the simulation: the two characters you can talk to (Lyra, Orren), the
 * Echo Memory crystals, and the keepsakes the final choice leaves in the Refuge.
 * They never fight and never block a path for long: characters are solid only so you do
 * not walk through them, like the villagers.
 */
import { N } from '../i18n/mark.ts';
import { Prop } from './props.ts';
import type { World } from './World.ts';

export class StoryNpc extends Prop {
  readonly kind = 'storyNpc';
  readonly who: 'lyra' | 'orren';
  facing = 1;
  constructor(x: number, y: number, who: 'lyra' | 'orren') {
    super(x, y);
    this.who = who;
    this.hw = 5;
    this.hh = 4;
    this.solid = true;
    this.interactable = true;
    this.prompt = N('Talk');
  }
  update(world: World): void {
    super.update(world);
    const p = world.player;
    if (Math.hypot(p.x - this.x, p.y - this.y) < 48) this.facing = p.x >= this.x ? 1 : -1;
  }
  interact(world: World): void {
    world.events.push({ t: 'talk', id: this.who });
  }
}

/** A place where the Resonator can rebuild a moment. */
export class MemoryEcho extends Prop {
  readonly kind = 'memoryEcho';
  readonly memory: string;
  recovered: boolean;
  constructor(x: number, y: number, memory: string, recovered: boolean) {
    super(x, y);
    this.memory = memory;
    this.recovered = recovered;
    this.hw = 6;
    this.hh = 6;
    this.interactable = true;
    this.prompt = N('Remember');
  }
  interact(world: World): void {
    world.events.push({ t: 'memory', id: this.memory });
  }
}

/** What the Chapter One choice leaves in the Refuge. Decor only. */
export class Keepsake extends Prop {
  readonly kind = 'keepsake';
  readonly variant: 'lantern' | 'lectern';
  constructor(x: number, y: number, variant: 'lantern' | 'lectern') {
    super(x, y);
    this.variant = variant;
    this.hw = 5;
    this.hh = 4;
    this.solid = true;
    this.interactable = true;
    this.prompt = N('Look');
  }
  interact(world: World): void {
    world.events.push({ t: 'hint', text: this.variant === 'lantern' ? N('A memory lantern. The name under the flame reads: Teo.') : N('The Last Page, sealed in the Archive’s gold. It hums when you pass, then stops.') });
  }
}
