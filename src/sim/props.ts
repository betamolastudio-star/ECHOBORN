import { DT, TILE } from '../config/balance.ts';
import { N } from '../i18n/mark.ts';
import { newId, type Hit } from './Actor.ts';
import { ECHOES } from './echo/data.ts';
import type { EchoId } from './echo/types.ts';
import type { UpgradeId } from './upgrades.ts';
import type { World } from './World.ts';

export abstract class Prop {
  readonly id = newId();
  abstract readonly kind: string;
  x: number;
  y: number;
  hw = 8;
  hh = 8;
  solid = false;
  removed = false;
  interactable = false;
  /** Label for the contextual interact button. */
  prompt = '';
  t = 0;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
  update(_world: World): void {
    this.t += DT;
  }
  onHit(_world: World, _hit: Hit): void {}
  interact(_world: World): void {}
}

/** Thorny overgrowth. Blades bounce off; fire clears it. */
export class Bramble extends Prop {
  readonly kind = 'bramble';
  burning = -1;
  private warned = false;
  constructor(x: number, y: number) {
    super(x, y);
    this.solid = true;
  }
  update(world: World): void {
    super.update(world);
    if (this.burning >= 0) {
      this.burning += DT;
      if (this.burning > 0.6) {
        this.removed = true;
        this.solid = false;
      }
    }
  }
  onHit(world: World, hit: Hit): void {
    if (this.burning >= 0) return;
    if (hit.tags?.includes('fire')) {
      this.burning = 0;
      world.fx.push({ t: 'burn', x: this.x, y: this.y });
      world.sfx('burn', this.x, this.y);
      world.events.push({ t: 'puzzleSolved', id: 'bramble' });
      // fire spreads to touching brambles
      for (const p of world.props) {
        if (p !== this && p instanceof Bramble && p.burning < 0 && Math.abs(p.x - this.x) <= TILE && Math.abs(p.y - this.y) <= TILE) {
          p.onHit(world, hit);
        }
      }
    } else if (hit.tags?.includes('blade')) {
      world.fx.push({ t: 'tink', x: this.x, y: this.y });
      world.sfx('tink', this.x, this.y);
      if (!this.warned) {
        this.warned = true;
        world.events.push({ t: 'hint', text: N('Blades bounce off the brambles. Fire would clear them.') });
      }
    }
  }
}

/** Heavy stone. Pulse shoves it tile by tile until it hits something. */
export class Boulder extends Prop {
  readonly kind = 'boulder';
  private mx = 0;
  private my = 0;
  private targetX = 0;
  private targetY = 0;
  moving = false;
  /** Once it rests on a solved plate it stays there. */
  locked = false;
  private prevX: number | null = null;
  private prevY: number | null = null;

  /** Recall hook: slides back to where it was before the last push (never off a solved plate). */
  onRecall(world: World): boolean {
    if (this.moving || this.locked || this.prevX === null || this.prevY === null) return false;
    this.solid = false;
    const free = world.isFree(this.prevX, this.prevY, this.hw) && this.clearOfActors(world, this.prevX, this.prevY);
    this.solid = true;
    if (!free) return false;
    this.targetX = this.prevX;
    this.targetY = this.prevY;
    this.prevX = this.prevY = null;
    this.moving = true;
    world.sfx('rewind', this.x, this.y);
    return true;
  }
  private readonly homeX: number;
  private readonly homeY: number;
  constructor(x: number, y: number) {
    super(x, y);
    this.homeX = x;
    this.homeY = y;
    this.solid = true;
    this.hw = this.hh = 7;
    this.prompt = N('Call the boulder back');
  }
  /** A misplaced boulder can be recalled to where it started, so the puzzle can never soft-lock. */
  interact(world: World): void {
    if (this.moving || this.locked) return;
    this.solid = false;
    const free = world.isFree(this.homeX, this.homeY, this.hw) && this.clearOfActors(world, this.homeX, this.homeY);
    this.solid = true;
    if (!free) {
      world.events.push({ t: 'hint', text: N('Step away from where the boulder started to call it back.') });
      return;
    }
    world.fx.push({ t: 'spawn', x: this.x, y: this.y });
    this.x = this.homeX;
    this.y = this.homeY;
    this.prevX = this.prevY = null;
    world.fx.push({ t: 'spawn', x: this.x, y: this.y });
    world.sfx('blink', this.x, this.y);
  }
  onHit(world: World, hit: Hit): void {
    if (this.moving) return;
    if (!hit.tags?.includes('push')) {
      if (hit.tags?.includes('blade')) {
        world.fx.push({ t: 'tink', x: this.x, y: this.y });
        world.sfx('tink', this.x, this.y);
        world.events.push({ t: 'hint', text: N('Too heavy to move by hand.') });
      }
      return;
    }
    const dx = this.x - hit.sx;
    const dy = this.y - hit.sy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.mx = Math.sign(dx);
      this.my = 0;
    } else {
      this.mx = 0;
      this.my = Math.sign(dy);
    }
    // slide until something stops it (capped so it never crosses the whole map)
    let tiles = 0;
    let cx = this.x;
    let cy = this.y;
    this.solid = false;
    while (tiles < 8) {
      const nx = cx + this.mx * TILE;
      const ny = cy + this.my * TILE;
      if (!world.isFree(nx, ny, this.hw) || !this.clearOfActors(world, nx, ny)) break;
      cx = nx;
      cy = ny;
      tiles++;
    }
    this.solid = true;
    if (tiles === 0) return;
    this.prevX = this.x;
    this.prevY = this.y;
    this.targetX = cx;
    this.targetY = cy;
    this.moving = true;
    world.sfx('rumble', this.x, this.y);
  }
  private clearOfActors(world: World, x: number, y: number): boolean {
    const p = world.player;
    return Math.abs(p.x - x) > this.hw + p.r || Math.abs(p.y - y) > this.hh + p.r;
  }
  update(world: World): void {
    super.update(world);
    this.interactable = !this.moving && !this.locked && (this.x !== this.homeX || this.y !== this.homeY);
    if (!this.moving) return;
    const step = 150 * DT;
    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const d = Math.hypot(dx, dy);
    if (d <= step) {
      this.x = this.targetX;
      this.y = this.targetY;
      this.moving = false;
      world.shake(2, 0.12);
      world.sfx('thud', this.x, this.y);
    } else {
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
    }
  }
}

/** Pressure plate. Pressed by the player, a Mirror double, or a boulder. */
export class Plate extends Prop {
  readonly kind = 'plate';
  pressed = false;
  readonly group: string;
  constructor(x: number, y: number, group: string) {
    super(x, y);
    this.group = group;
  }
  update(world: World): void {
    super.update(world);
    const was = this.pressed;
    this.pressed = this.isPressed(world);
    if (this.pressed !== was) {
      world.fx.push({ t: 'plate', x: this.x, y: this.y, on: this.pressed });
      world.sfx(this.pressed ? 'plateOn' : 'plateOff', this.x, this.y);
    }
  }
  private isPressed(world: World): boolean {
    const near = (x: number, y: number) => Math.abs(x - this.x) < 8 && Math.abs(y - this.y) < 8;
    const p = world.player;
    if (!p.dead && near(p.x, p.y)) return true;
    for (const e of world.effects) if (e.kind === 'ghost' && near(e.x, e.y)) return true;
    for (const b of world.props) if (b instanceof Boulder && !b.moving && near(b.x, b.y)) return true;
    return false;
  }
}

/** Fracture barrier. Closed gates are solid. */
export class Gate extends Prop {
  readonly kind = 'gate';
  open = false;
  readonly group: string;
  /** Visual style: 'rift' for puzzle gates, 'vines' for encounter locks. */
  readonly style: 'rift' | 'vines';
  constructor(x: number, y: number, group: string, style: 'rift' | 'vines', startOpen: boolean) {
    super(x, y);
    this.group = group;
    this.style = style;
    this.open = startOpen;
    this.solid = !startOpen;
  }
  setOpen(world: World, open: boolean): void {
    if (this.open === open) return;
    if (!open) {
      // never trap the player inside a closing gate
      const p = world.player;
      if (Math.abs(p.x - this.x) < this.hw + p.r && Math.abs(p.y - this.y) < this.hh + p.r) return;
    }
    this.open = open;
    this.solid = !open;
    this.t = 0;
    world.fx.push({ t: 'gate', x: this.x, y: this.y, open });
  }
}

/** Links plates to gates: when every plate in the group is pressed at the same time, the gates open for good. */
export class PlateGroup extends Prop {
  readonly kind = 'plategroup';
  solved = false;
  readonly group: string;
  constructor(group: string) {
    super(0, 0);
    this.group = group;
    this.hw = this.hh = 0;
  }
  update(world: World): void {
    if (this.solved) return;
    const plates = world.props.filter((p): p is Plate => p instanceof Plate && p.group === this.group);
    if (plates.length && plates.every((p) => p.pressed)) {
      this.solved = true;
      for (const g of world.props) if (g instanceof Gate && g.group === this.group) g.setOpen(world, true);
      for (const b of world.props) if (b instanceof Boulder && plates.some((p) => Math.abs(p.x - b.x) < 8 && Math.abs(p.y - b.y) < 8)) b.locked = true;
      world.sfx('solve');
      world.events.push({ t: 'puzzleSolved', id: this.group });
    }
  }
}

/** Ancient shrine holding an Echo. */
export class Shrine extends Prop {
  readonly kind = 'shrine';
  readonly echo: EchoId;
  spent = false;
  constructor(x: number, y: number, echo: EchoId) {
    super(x, y);
    this.echo = echo;
    this.solid = true;
    this.hw = 7;
    this.hh = 5;
    this.interactable = true;
    this.prompt = N('Take the echo');
  }
  interact(world: World): void {
    if (this.spent) return;
    this.spent = true;
    this.interactable = false;
    world.addPickup(new Pickup(this.x, this.y + 12, 'echo', this.echo));
    world.sfx('shrine', this.x, this.y);
  }
}

/** Lanterns light when you pass within this distance (px). */
export const LANTERN_REACH = 34;

/** Checkpoint lantern. Lighting it restores health and saves. */
export class Lantern extends Prop {
  readonly kind = 'lantern';
  lit = false;
  readonly key: string;
  constructor(x: number, y: number, key: string) {
    super(x, y);
    this.key = key;
    this.solid = true;
    this.hw = 3;
    this.hh = 3;
  }
  update(world: World): void {
    super.update(world);
    const p = world.player;
    if (p.state === 'dead') return;
    const near = Math.hypot(p.x - this.x, p.y - this.y) < LANTERN_REACH;
    if (near && !this.near) {
      if (!this.lit) {
        this.lit = true;
        world.sfx('lantern', this.x, this.y);
      }
      if (p.hp < p.maxHp) world.fx.push({ t: 'heal', x: p.x, y: p.y });
      p.heal(p.maxHp);
      const at = world.findFreeNear(this.x, this.y + 14, p.r) ?? { x: p.x, y: p.y };
      world.events.push({ t: 'checkpoint', id: this.key, x: at.x, y: at.y });
    }
    this.near = near;
  }
  private near = false;
}

/** Readable stone tablet. */
export class Sign extends Prop {
  readonly kind = 'sign';
  readonly text: string;
  constructor(x: number, y: number, text: string) {
    super(x, y);
    this.text = text;
    this.solid = true;
    this.hw = 5;
    this.hh = 3;
    this.interactable = true;
    this.prompt = N('Read');
  }
  interact(world: World): void {
    world.events.push({ t: 'hint', text: this.text });
  }
}

/** Collectible: an Echo shard or a small vital mote that heals. */
export class Pickup {
  readonly id = newId();
  x: number;
  y: number;
  readonly type: 'echo' | 'mote' | 'upgrade' | 'fragment';
  readonly echo: EchoId | null;
  readonly upgrade: UpgradeId | null;
  taken = false;
  t = 0;
  constructor(x: number, y: number, type: 'echo' | 'mote' | 'upgrade' | 'fragment', echo: EchoId | null, upgrade: UpgradeId | null = null) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.echo = echo;
    this.upgrade = upgrade;
  }
  update(world: World): void {
    this.t += DT;
    if (this.t < 0.5) return; // let it pop out first
    const p = world.player;
    if (p.state === 'dead') return;
    const d = Math.hypot(p.x - this.x, p.y - this.y);
    if (d < 30) {
      const k = Math.min(1, (this.type === 'echo' ? 4 : 7) * DT);
      this.x += (p.x - this.x) * k;
      this.y += (p.y - 4 - this.y) * k;
    }
    if (d < 8) {
      this.taken = true;
      if (this.type === 'mote') {
        p.heal(1);
        world.fx.push({ t: 'heal', x: p.x, y: p.y });
        world.sfx('mote');
        return;
      }
      if (this.type === 'fragment') {
        world.fx.push({ t: 'upgrade', x: this.x, y: this.y });
        world.events.push({ t: 'fragment' });
        world.sfx('mote');
        return;
      }
      if (this.type === 'upgrade') {
        p.grantUpgrade(this.upgrade!);
        world.fx.push({ t: 'upgrade', x: this.x, y: this.y });
        world.events.push({ t: 'upgradeGained', id: this.upgrade! });
        world.sfx('upgrade');
        return;
      }
      const id = this.echo!;
      world.fx.push({ t: 'pickup', x: this.x, y: this.y, color: ECHOES[id].color });
      if (p.grantEcho(id)) world.events.push({ t: 'echoGained', id, x: this.x, y: this.y });
      else {
        p.resonance = 100;
        p.heal(1);
        world.events.push({ t: 'echoOverflow', id });
        world.sfx('mote');
      }
    }
  }
}
