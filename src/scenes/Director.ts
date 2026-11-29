/**
 * Runs the declarative story scenes of src/story/script.ts on top of the game scene:
 * camera pans, actors and memory ghosts, subtitles, conversations, sounds.
 *
 * Guarantees, whatever happens (skip, error, a choice, an area change):
 *  - a scene's effects are applied once, when it starts, so skipping never loses them;
 *  - a choice is always the player's: skipping stops at it;
 *  - the player gets control back (finally), and the scene is marked as seen.
 */
import Phaser from 'phaser';
import type { Audio, MusicTrack } from '../audio/Audio.ts';
import type { SaveData } from '../game/save.ts';
import { L } from '../i18n/index.ts';
import { N } from '../i18n/mark.ts';
import { TALKS, type Cinematic, type Line, type MemoryDef, type Step, type Talk } from '../story/script.ts';
import { addMemory, choose, discover, hasSeen, markSeen, meet } from '../story/state.ts';
import type { World } from '../sim/World.ts';
import type { StoryUI } from '../ui/StoryUI.ts';
import type { UI } from '../ui/UI.ts';

export interface DirectorHost {
  readonly scene: Phaser.Scene;
  readonly story: StoryUI;
  readonly ui: UI;
  readonly audio: Audio;
  readonly save: SaveData;
  world(): World;
  persist(): void;
  setCinematic(on: boolean): void;
  /** A menu, a card or a transition owns the screen: scenes wait for it. */
  busyElsewhere(): boolean;
  /** World-space camera target while a scene runs; null hands the camera back. */
  camTarget: { x: number; y: number } | null;
  /** Phase 7 stage commands (rain, flashes, visions...). `skipped` asks for the end state at once. */
  stage?(st: Extract<Step, { k: 'stage' }>, skipped: boolean): Promise<void> | void;
  /** Where the hero stands now (emote bubbles). */
  heroAt?(): { x: number; y: number };
}

const T = (t: number) => t * 16 + 8;
const SPRITES: Record<string, [string, string, boolean]> = {
  // sprite → [texture, frame prefix, has idle frames]
  lyra: ['chars', 'lyra', true],
  orren: ['chars', 'orren', true],
  watcher: ['chars', 'watcher', false],
  keeper: ['chars', 'keeper', true],
  teo: ['chars', 'teo', true],
  child: ['chars', 'child', true],
  knight: ['chars', 'captain', true],
  villager: ['refuge', 'npcCarto', true],
  smith: ['refuge', 'npcSmith', true],
  // Phase 7
  hero: ['hero', 'down_idle', true],
  archivist: ['archivist', 'idle', true],
  bram: ['chars', 'bram', true],
  scribe: ['refuge', 'npcScribe', true],
  kid: ['refuge', 'npcKid', true],
  ancient: ['secrets', 'ancientRes', false],
};

/** 5x7 pixel bubbles for emotes, drawn once into a canvas texture. */
const EMOTES: Record<string, string[]> = {
  '?': ['.###.', '#...#', '...#.', '..#..', '..#..', '.....', '..#..'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '…': ['.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'],
  '♪': ['..###', '..#.#', '..#..', '..#..', '###..', '###..', '.....'],
};
export function emoteTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('emotes')) return;
  const keys = Object.keys(EMOTES);
  const c = document.createElement('canvas');
  c.width = keys.length * 11;
  c.height = 12;
  const g = c.getContext('2d')!;
  keys.forEach((k, i) => {
    const x0 = i * 11;
    g.fillStyle = '#1d1a2b';
    g.fillRect(x0, 0, 11, 11);
    g.fillStyle = '#f6efd8';
    g.fillRect(x0 + 1, 1, 9, 9);
    g.fillStyle = '#1d1a2b';
    EMOTES[k].forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && g.fillRect(x0 + 3 + x, 2 + y, 1, 1)));
    g.fillStyle = '#f6efd8';
    g.fillRect(x0 + 4, 10, 2, 1);
  });
  const tex = scene.textures.addCanvas('emotes', c)!;
  keys.forEach((k, i) => tex.add(k, 0, i * 11, 0, 11, 12));
}
const MUSIC: readonly string[] = ['grove', 'crossing', 'refuge', 'expedition', 'archivist', 'theme', 'memory'];

interface Actor {
  img: Phaser.GameObjects.Image;
  prefix: string;
  idle: boolean;
  posed: boolean;
}

export class Director {
  private readonly host: DirectorHost;
  private chain: Promise<void> = Promise.resolve();
  private running = 0;
  private skipped = false;
  private wakers: (() => void)[] = [];
  private actors = new Map<string, Actor>();
  private idleTimer: Phaser.Time.TimerEvent | null = null;
  private idleFrame = 0;
  private destroyed = false;
  private talkOpen = false;

  constructor(host: DirectorHost) {
    this.host = host;
  }

  get busy(): boolean {
    return this.running > 0;
  }

  /** Queues a scene. Resolves when it (and anything queued before it) is over. */
  play(c: Cinematic): Promise<void> {
    this.chain = this.chain.then(() => this.run(c));
    return this.chain;
  }

  /** An Echo Memory: the violet tint, the camera on the spot, then its ghosts. */
  playMemory(m: MemoryDef): Promise<void> {
    return this.play({
      id: m.id,
      effects: [{ memory: m.id }, { discovery: m.note }],
      steps: [
        { k: 'bars', on: true },
        { k: 'memory', on: true },
        { k: 'sfx', id: 'memory' },
        { k: 'cam', x: m.at[0], y: m.at[1] - 1, s: 0.8 },
        { k: 'title', text: m.title, sub: N('Echo Memory'), s: 1.6 },
        ...m.steps,
        { k: 'wait', s: 0.4 },
        { k: 'memory', on: false },
        { k: 'follow', s: 0.5 },
        { k: 'bars', on: false },
      ],
    });
  }

  /** A conversation outside a scene (talking to someone). Marked as seen. */
  talk(id: string): Promise<void> {
    return this.play({ id, ambient: true, steps: [{ k: 'talk', id }] });
  }

  /** One spoken line in the dialogue box, not recorded (repeatable small talk). */
  line(line: Line): Promise<void> {
    const t: Talk = { id: 'line', lines: [line] };
    this.chain = this.chain.then(() => this.host.story.talk(t).then(() => undefined));
    return this.chain;
  }

  /** Pages of a diary, a letter or an inscription in the dialogue box (already translated). */
  read(name: string, lines: string[]): Promise<void> {
    const t: Talk = { id: 'read', lines: lines.map((text) => ({ who: 'voice', text, name })) };
    this.chain = this.chain.then(() => this.host.story.talk(t).then(() => undefined));
    return this.chain;
  }

  /** A short line during play, without stopping anything (boss lines). */
  bark(line: Line, seconds = 2.6): void {
    if (this.busy) return;
    void this.host.story.subtitle(line, seconds);
  }

  /** Resolves when no menu or card is open (checked every 100 ms). */
  private whenFree(): Promise<void> {
    if (!this.host.busyElsewhere()) return Promise.resolve();
    return new Promise((resolve) => {
      const ev = this.host.scene.time.addEvent({
        delay: 100,
        loop: true,
        callback: () => {
          if (this.destroyed || !this.host.busyElsewhere()) {
            ev.remove();
            resolve();
          }
        },
      });
    });
  }

  private async run(c: Cinematic): Promise<void> {
    await this.whenFree();
    if (this.destroyed) return;
    const { save, story } = this.host;
    this.running++;
    this.skipped = false;
    this.host.setCinematic(true);
    for (const e of c.effects ?? []) {
      if ('meet' in e) meet(save, e.meet);
      else if ('memory' in e) addMemory(save, e.memory);
      else discover(save, e.discovery);
    }
    this.host.persist();
    const removeSkip = story.skip(() => this.skip());
    this.idleTimer = this.host.scene.time.addEvent({ delay: 480, loop: true, callback: () => this.animateIdle() });
    try {
      for (const st of c.steps) {
        if (this.destroyed) break;
        await this.step(st);
      }
    } catch (err) {
      console.error('[echoborn] scene failed, handing control back', c.id, err);
    } finally {
      removeSkip();
      this.running--;
      // a scene cut short by an area change leaves the next area alone
      if (!this.destroyed) {
        this.cleanup();
        markSeen(save, c.id);
        this.host.persist();
        if (this.running === 0) this.host.setCinematic(false);
      }
    }
  }

  private skip(): void {
    this.skipped = true;
    this.host.story.clearSubtitle();
    for (const w of this.wakers.splice(0)) w();
  }

  private wait(s: number): Promise<void> {
    if (this.skipped || s <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      let fired = false;
      const done = () => {
        if (fired) return;
        fired = true;
        resolve();
      };
      this.host.scene.time.delayedCall(s * 1000, done);
      this.wakers.push(done);
    });
  }

  private race(p: Promise<void>): Promise<void> {
    if (this.skipped) return Promise.resolve();
    return Promise.race([p, new Promise<void>((r) => this.wakers.push(r))]);
  }

  private camStart(): { x: number; y: number } {
    if (!this.host.camTarget) {
      const cam = this.host.scene.cameras.main;
      this.host.camTarget = { x: cam.midPoint.x, y: cam.midPoint.y };
    }
    return this.host.camTarget;
  }

  private async step(st: Step): Promise<void> {
    const { scene, story, audio } = this.host;
    const world = this.host.world();
    switch (st.k) {
      case 'zoom': {
        const cam = scene.cameras.main;
        scene.tweens.killTweensOf(cam);
        if (this.skipped || st.s <= 0.06) {
          cam.setZoom(st.to);
          return;
        }
        scene.tweens.add({ targets: cam, zoom: st.to, duration: st.s * 1000, ease: 'Sine.easeInOut' });
        return this.wait(st.s);
      }
      case 'stage': {
        const r = this.host.stage?.(st, this.skipped);
        if (r && !this.skipped) return this.race(r);
        return;
      }
      case 'emote': {
        if (this.skipped) return;
        emoteTexture(scene);
        const a = st.id === 'hero' ? null : this.actors.get(st.id);
        const at = a ? { x: a.img.x, y: a.img.y - a.img.height - 2 } : this.host.heroAt ? { x: this.host.heroAt().x, y: this.host.heroAt().y - 30 } : null;
        if (!at || !scene.textures.get('emotes').has(st.icon)) return;
        const b = scene.add.image(at.x, at.y, 'emotes', st.icon).setOrigin(0.5, 1).setDepth(200000).setScale(0.2);
        this.bubbles.push(b);
        scene.tweens.add({ targets: b, scale: 1, duration: 160, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: b, alpha: 0, delay: (st.s ?? 1.4) * 1000, duration: 300, onComplete: () => b.destroy() });
        return;
      }
      case 'wait':
        return this.wait(st.s);
      case 'cam': {
        const tgt = this.camStart();
        scene.tweens.killTweensOf(tgt);
        if (this.skipped) return;
        scene.tweens.add({ targets: tgt, x: T(st.x), y: T(st.y), duration: st.s * 1000, ease: 'Sine.easeInOut' });
        return this.wait(st.s);
      }
      case 'follow': {
        const tgt = this.camStart();
        scene.tweens.killTweensOf(tgt);
        const p = world.player;
        if (!this.skipped) {
          scene.tweens.add({ targets: tgt, x: p.x, y: p.y - 8, duration: st.s * 1000, ease: 'Sine.easeInOut' });
          await this.wait(st.s);
        }
        this.host.camTarget = null;
        return;
      }
      case 'fade':
        this.host.ui.fade(st.to > 0.5);
        return this.wait(st.s);
      case 'memory':
        story.memoryTint(st.on);
        return;
      case 'bars':
        story.bars(st.on);
        return;
      case 'actor': {
        const [tex, prefix, idle] = SPRITES[st.sprite];
        const single = !scene.textures.get(tex).has(`${prefix}0`);
        const img = scene.add.image(T(st.x), T(st.y) + 6, tex, single ? prefix : `${prefix}0`).setOrigin(0.5, 1).setDepth(T(st.y) + 5).setFlipX(!!st.flip);
        if (st.ghost) {
          img.setTint(st.tint ?? 0xc8b4ff).setAlpha(0);
          scene.tweens.add({ targets: img, alpha: 0.78, duration: (st.s ?? 0.5) * 1000, onComplete: () => scene.tweens.add({ targets: img, alpha: { from: 0.78, to: 0.5 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) });
        } else {
          if (st.tint !== undefined) img.setTint(st.tint);
          img.setAlpha(0);
          scene.tweens.add({ targets: img, alpha: st.alpha ?? 1, duration: (st.s ?? 0.3) * 1000 });
        }
        if (single) {
          this.actors.get(st.id)?.img.destroy();
          this.actors.set(st.id, { img, prefix, idle: false, posed: true });
          return;
        }
        this.actors.get(st.id)?.img.destroy();
        this.actors.set(st.id, { img, prefix, idle, posed: false });
        return;
      }
      case 'move': {
        const a = this.actors.get(st.id);
        if (!a) return;
        const tx = T(st.x);
        const ty = T(st.y);
        if (Math.abs(tx - a.img.x) > 1) a.img.setFlipX(tx < a.img.x);
        if (this.skipped) {
          a.img.setPosition(tx, ty + 6);
          return;
        }
        scene.tweens.add({ targets: a.img, x: tx, y: ty + 6, duration: st.s * 1000, ease: 'Sine.easeInOut', onUpdate: () => a.img.setDepth(a.img.y - 1) });
        if (st.wait) return this.wait(st.s);
        return;
      }
      case 'pose': {
        const a = this.actors.get(st.id);
        if (!a) return;
        a.posed = true;
        a.img.setFrame(`${a.prefix}${st.frame}`);
        return;
      }
      case 'remove': {
        const a = this.actors.get(st.id);
        if (!a) return;
        this.actors.delete(st.id);
        scene.tweens.killTweensOf(a.img);
        if (this.skipped) {
          a.img.destroy();
          return;
        }
        scene.tweens.add({ targets: a.img, alpha: 0, duration: (st.s ?? 0.4) * 1000, onComplete: () => a.img.destroy() });
        return this.wait((st.s ?? 0.4) * 0.5);
      }
      case 'say':
        return this.race(story.subtitle(st.line, st.s ?? Math.min(4.5, 1.4 + L(st.line.text).length * 0.045)));
      case 'talk': {
        const talk = TALKS[st.id];
        if (!talk) return;
        if (this.skipped && !talk.choice) {
          markSeen(this.host.save, st.id);
          return;
        }
        const signal = { skipped: this.skipped };
        this.talkOpen = true;
        const picked = await story.talk(talk, { seen: hasSeen(this.host.save, st.id), signal });
        this.talkOpen = false;
        if (this.destroyed) return;
        if (talk.choice && picked) choose(this.host.save, talk.choice.key, picked);
        markSeen(this.host.save, st.id);
        this.host.persist();
        return;
      }
      case 'sfx':
        if (!this.skipped) audio.play(st.id);
        return;
      case 'music':
        if (MUSIC.includes(st.track)) audio.playTrack(st.track as MusicTrack);
        return;
      case 'fx':
        if (!this.skipped) world.fx.push({ t: st.t, x: T(st.x), y: T(st.y) } as never);
        return;
      case 'shake':
        if (!this.skipped) world.shake(st.a, st.s);
        return;
      case 'title':
        return this.race(story.title(st.text, st.sub ?? '', st.s));
    }
  }

  private bubbles: Phaser.GameObjects.Image[] = [];

  private animateIdle(): void {
    this.idleFrame ^= 1;
    for (const a of this.actors.values()) if (a.idle && !a.posed) a.img.setFrame(`${a.prefix}${this.idleFrame}`);
  }

  private cleanup(): void {
    const { story, scene } = this.host;
    for (const a of this.actors.values()) {
      scene.tweens.killTweensOf(a.img);
      a.img.destroy();
    }
    this.actors.clear();
    this.idleTimer?.remove();
    this.idleTimer = null;
    for (const w of this.wakers.splice(0)) w();
    story.clearSubtitle();
    story.memoryTint(false);
    story.bars(false);
    if (this.host.camTarget) scene.tweens.killTweensOf(this.host.camTarget);
    this.host.camTarget = null;
    // Phase 7: zoom, stage effects and bubbles never outlive their scene. When the game scene is
    // shutting down (an area change) its camera is already gone: nothing here may throw, or the
    // next area would never start.
    const cam = scene.cameras?.main;
    if (cam) {
      scene.tweens?.killTweensOf(cam);
      cam.setZoom(1);
    }
    for (const b of this.bubbles.splice(0)) b.destroy();
    try {
      this.host.stage?.({ k: 'stage', cmd: 'reset' }, true);
    } catch (err) {
      console.warn('[echoborn] stage reset skipped', err);
    }
  }

  /** The scene is going away (area change): drop everything. */
  destroy(): void {
    this.skip();
    this.cleanup();
    this.destroyed = true;
    if (this.talkOpen) this.host.ui.closeModal();
  }
}
