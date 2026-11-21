import { DT, TILE } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import type { Hit } from './Actor.ts';
import { Zone } from './echo/prims.ts';
import { Hazard } from './hazards.ts';
import { Gate, Prop } from './props.ts';
import type { World } from './World.ts';

/** True while the player's body overlaps a rectangle. */
const playerOn = (world: World, x: number, y: number, hw: number, hh: number): boolean => {
  const p = world.player;
  return Math.abs(p.x - x) < hw + p.r && Math.abs(p.y - y) < hh + p.r;
};

/**
 * A slab of old bridge drifting up and down a void channel. It lines up with the
 * crossing for an instant on every swing. Chain it with Anchor while it lines up and
 * it holds as a bridge. It never vanishes from under the player.
 */
export class DriftSpan extends Prop {
  readonly kind = 'driftSpan';
  readonly tiles: [number, number][];
  readonly alignedY: number;
  readonly amp: number;
  private phase = 0;
  anchored = 0;
  bridged = false;

  constructor(x: number, alignedY: number, tiles: [number, number][], amp: number) {
    super(x, alignedY - amp);
    this.alignedY = alignedY;
    this.amp = amp;
    this.tiles = tiles;
    this.hw = (tiles.length * TILE) / 2;
    this.hh = 8;
  }

  /** Anchor hook: freezes the span; if it is close to lined up it snaps into place. */
  onAnchor(world: World, seconds: number): void {
    this.anchored = seconds + 1.5;
    if (Math.abs(this.y - this.alignedY) <= 12) {
      this.y = this.alignedY;
      this.setBridge(world, true);
      world.sfx('solve', this.x, this.y);
      world.events.push({ t: 'puzzleSolved', id: 'c:drift' });
    } else {
      world.events.push({ t: 'hint', text: N('The span stopped, but not in line with the crossing. Chain it when it lines up.') });
    }
  }

  private setBridge(world: World, on: boolean): void {
    this.bridged = on;
    for (const [tx, ty] of this.tiles) world.map.setGround(tx, ty, on ? 'k' : 'v');
  }

  update(world: World): void {
    super.update(world);
    if (this.anchored > 0) {
      this.anchored -= DT;
      if (this.anchored <= 0 && this.bridged) {
        // keep holding while the player stands on it: no arbitrary falls
        if (playerOn(world, this.x, this.alignedY, this.hw, this.hh)) this.anchored = 0.25;
        else this.setBridge(world, false);
      }
      return;
    }
    this.phase += DT;
    this.y = this.alignedY + Math.sin(this.phase * 1.25) * this.amp;
  }
}

/**
 * A bridge that crumbles into the void as you approach. Its outline lingers as an
 * echo; touch the outline with a Recall disc and the bridge returns for a while.
 */
export class FallenSpan extends Prop {
  readonly kind = 'fallenSpan';
  readonly tiles: [number, number][];
  state: 'intact' | 'fallen' | 'restored' = 'intact';
  restoreT = 0;
  readonly trigger: { x: number; y: number };

  constructor(tiles: [number, number][], trigger: { x: number; y: number }) {
    const xs = tiles.map((t) => t[0]);
    const ys = tiles.map((t) => t[1]);
    const cx = ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * TILE;
    const cy = ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * TILE;
    super(cx, cy);
    this.tiles = tiles;
    this.trigger = trigger;
    this.hw = ((Math.max(...xs) - Math.min(...xs) + 1) * TILE) / 2;
    this.hh = ((Math.max(...ys) - Math.min(...ys) + 1) * TILE) / 2;
  }

  private set(world: World, walk: boolean): void {
    for (const [tx, ty] of this.tiles) world.map.setGround(tx, ty, walk ? 'k' : 'v');
  }

  /** Recall hook. */
  onRecall(world: World): boolean {
    if (this.state !== 'fallen') return false;
    this.state = 'restored';
    this.restoreT = 9;
    this.set(world, true);
    world.sfx('rewind', this.x, this.y);
    world.events.push({ t: 'puzzleSolved', id: 'c:span' });
    return true;
  }

  update(world: World): void {
    super.update(world);
    if (this.state === 'intact') {
      const p = world.player;
      if (Math.hypot(p.x - this.trigger.x, p.y - this.trigger.y) < 28) {
        this.state = 'fallen';
        this.set(world, false);
        world.fx.push({ t: 'fall', x: this.x, y: this.y });
        world.shake(4, 0.4);
        world.sfx('collapse', this.x, this.y);
        world.events.push({ t: 'hint', text: N('The bridge fell into the void. Its echo still hangs where it stood.') });
      }
    } else if (this.state === 'restored') {
      this.restoreT -= DT;
      if (this.restoreT <= 0) {
        if (playerOn(world, this.x, this.y, this.hw, this.hh)) this.restoreT = 0.25;
        else {
          this.state = 'fallen';
          this.set(world, false);
          world.fx.push({ t: 'fall', x: this.x, y: this.y });
          world.sfx('collapse', this.x, this.y);
        }
      }
    }
  }
}

/** Soil socket: pressed while Thorn roots grow over it. */
export class RootSocket extends Prop {
  readonly kind = 'rootSocket';
  pressed = false;
  readonly group: string;
  constructor(x: number, y: number, group: string) {
    super(x, y);
    this.group = group;
  }
  update(world: World): void {
    super.update(world);
    const was = this.pressed;
    this.pressed = world.effects.some((e) => e instanceof Zone && !e.dead && e.o.style === 'thorn' && e.grown >= 1 && e.overlaps(this.x, this.y, 6));
    if (this.pressed !== was) {
      world.fx.push({ t: 'plate', x: this.x, y: this.y, on: this.pressed });
      world.sfx(this.pressed ? 'plateOn' : 'plateOff', this.x, this.y);
    }
  }
}

/** Opens its gates when every socket of the group is gripped at once. */
export class SocketGroup extends Prop {
  readonly kind = 'socketgroup';
  solved = false;
  readonly group: string;
  constructor(group: string) {
    super(0, 0);
    this.group = group;
    this.hw = this.hh = 0;
  }
  update(world: World): void {
    if (this.solved) return;
    const s = world.props.filter((p): p is RootSocket => p instanceof RootSocket && p.group === this.group);
    if (s.length && s.every((p) => p.pressed)) {
      this.solved = true;
      for (const g of world.props) if (g instanceof Gate && g.group === this.group) g.setOpen(world, true);
      world.sfx('solve');
      world.events.push({ t: 'puzzleSolved', id: this.group });
    }
  }
}

/** A lever that opens a shortcut gate for good. */
export class Lever extends Prop {
  readonly kind = 'lever';
  pulled = false;
  readonly group: string;
  constructor(x: number, y: number, group: string, pulled: boolean) {
    super(x, y);
    this.group = group;
    this.pulled = pulled;
    this.solid = true;
    this.hw = 4;
    this.hh = 4;
    this.interactable = !pulled;
    this.prompt = N('Pull the lever');
  }
  interact(world: World): void {
    if (this.pulled) return;
    this.pulled = true;
    this.interactable = false;
    for (const g of world.props) if (g instanceof Gate && g.group === this.group) g.setOpen(world, true);
    world.sfx('lever', this.x, this.y);
    world.sfx('solve');
    world.events.push({ t: 'puzzleSolved', id: this.group });
  }
}

/** Resin pod in the Rootbound arena: fire makes it explode (hurting the guardian); Pulse rolls it. */
export class ResinPod extends Prop {
  readonly kind = 'resinPod';
  private readonly homeX: number;
  private readonly homeY: number;
  respawn = 0;
  private slide: { x: number; y: number } | null = null;

  constructor(x: number, y: number) {
    super(x, y);
    this.homeX = x;
    this.homeY = y;
    this.solid = true;
    this.hw = this.hh = 5;
  }

  get ready(): boolean {
    return this.respawn <= 0;
  }

  onHit(world: World, hit: Hit): void {
    if (!this.ready) return;
    if (hit.tags?.includes('fire')) {
      this.respawn = 14;
      this.solid = false;
      this.slide = null;
      world.addEffect(new Hazard({ x: this.x, y: this.y, shape: { k: 'circle', r: 40 }, warn: 0.25, active: 0.1, dmg: 10, knock: 200, style: 'slam', hurtsEnemies: true, sparesPlayer: true }));
      world.fx.push({ t: 'burst', x: this.x, y: this.y, r: 34 });
      world.sfx('burst', this.x, this.y);
    } else if (hit.tags?.includes('push')) {
      const dx = this.x - hit.sx;
      const dy = this.y - hit.sy;
      const d = Math.hypot(dx, dy) || 1;
      this.slide = { x: (dx / d) * 150, y: (dy / d) * 150 };
    }
  }

  update(world: World): void {
    super.update(world);
    if (this.respawn > 0) {
      this.respawn -= DT;
      if (this.respawn <= 0) {
        this.x = this.homeX;
        this.y = this.homeY;
        this.solid = true;
        world.fx.push({ t: 'spawn', x: this.x, y: this.y });
      }
      return;
    }
    if (this.slide) {
      this.solid = false;
      const nx = this.x + this.slide.x * DT;
      const ny = this.y + this.slide.y * DT;
      if (world.isFree(nx, ny, this.hw) && !world.enemies.some((e) => !e.dead && Math.hypot(e.x - nx, e.y - ny) < e.r + this.hw)) {
        this.x = nx;
        this.y = ny;
        this.slide.x *= 0.96;
        this.slide.y *= 0.96;
        if (Math.hypot(this.slide.x, this.slide.y) < 10) this.slide = null;
      } else this.slide = null;
      this.solid = true;
    }
  }
}

/** Invisible trigger that moves the player to another area. */
export class AreaExit extends Prop {
  readonly kind = 'areaExit';
  readonly to: string;
  private armed = false;
  private fired = false;
  constructor(x: number, y: number, hw: number, hh: number, to: string) {
    super(x, y);
    this.hw = hw;
    this.hh = hh;
    this.to = to;
  }
  update(world: World): void {
    const inside = playerOn(world, this.x, this.y, this.hw, this.hh);
    // must step out once first, so arriving on top of an exit never bounces you back
    if (!inside) this.armed = true;
    if (inside && this.armed && !this.fired && world.player.state !== 'dead') {
      this.fired = true;
      world.events.push({ t: 'areaExit', to: this.to });
    }
  }
}
