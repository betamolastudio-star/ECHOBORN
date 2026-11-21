import { DT } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import { Prop } from './props.ts';
import type { World } from './World.ts';

/** An altar in an expedition: run modifiers, an Echo Surge swap, or a healing shrine. */
export class Altar extends Prop {
  readonly kind = 'altar';
  readonly variant: 'mods' | 'surge' | 'heal';
  used = false;
  constructor(x: number, y: number, variant: Altar['variant']) {
    super(x, y);
    this.variant = variant;
    this.hw = 7;
    this.hh = 5;
    this.solid = true;
    this.interactable = true;
    this.prompt = variant === 'heal' ? N('Rest') : N('Choose');
  }
  interact(world: World): void {
    if (this.used) return;
    if (this.variant === 'heal') {
      this.used = true;
      this.interactable = false;
      const p = world.player;
      p.heal(p.maxHp);
      p.resonance = p.resMax;
      world.fx.push({ t: 'heal', x: p.x, y: p.y });
      world.sfx('lantern');
      return;
    }
    world.events.push({ t: 'station', id: `altar:${this.id}` });
  }
  /** Called by the game layer once a choice was made. */
  consume(): void {
    this.used = true;
    this.interactable = false;
  }
}

/** The way out: dark until the finale is won, then a swirling portal back to the Refuge. */
export class RunPortal extends Prop {
  readonly kind = 'portal';
  open = false;
  private fired = false;
  constructor(x: number, y: number) {
    super(x, y);
    this.hw = 12;
    this.hh = 8;
  }
  update(world: World): void {
    this.t += DT;
    if (!this.open || this.fired) return;
    const p = world.player;
    if (p.state !== 'dead' && Math.abs(p.x - this.x) < this.hw && Math.abs(p.y - this.y) < this.hh) {
      this.fired = true;
      world.events.push({ t: 'runExit' });
    }
  }
}
