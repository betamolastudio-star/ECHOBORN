/**
 * Watching a scene or an Echo Memory again, from the Memory Archive. The place where it
 * happened is rebuilt "out of time" from a copy of the save (nothing the replay does is
 * kept), drawn over the paused game, and played by the same Director with the same stage
 * effects. Skip works as always; when it ends the game resumes where it was.
 */
import Phaser from 'phaser';
import type { MusicTrack } from '../audio/Audio.ts';
import type { SaveData } from '../game/save.ts';
import { services } from '../game/services.ts';
import { WorldRenderer } from '../render/WorldRenderer.ts';
import { SecretEngine } from '../secrets/engine.ts';
import { decorFor } from '../secrets/layout.ts';
import { placeStory } from '../story/place.ts';
import { memoryById, SCENE_AREA, SCENES, type Step } from '../story/script.ts';
import type { World } from '../sim/World.ts';
import { storyLayer } from '../ui/storyLayer.ts';
import { createCrossing } from '../world/crossing.ts';
import { createGrove } from '../world/grove.ts';
import { createRefuge } from '../world/refuge.ts';
import { createStacks } from '../world/stacks.ts';
import { Director } from './Director.ts';
import { runStage } from './stage.ts';

export interface ReplayData {
  id: string;
  save: SaveData;
  /** The music to bring back afterwards. */
  music: MusicTrack;
  onDone: () => void;
}

const T = (t: number) => t * 16 + 8;

/** Where the camera (and Ilo) should be when a replay starts: the first place the scene looks at. */
function firstSpot(steps: Step[], fallback: [number, number]): [number, number] {
  for (const s of steps) if (s.k === 'cam' || s.k === 'actor') return [s.x, s.y];
  return fallback;
}

export class ReplayScene extends Phaser.Scene {
  private view!: WorldRenderer;
  private world!: World;
  private camTarget: { x: number; y: number } | null = null;
  private keys: string[] = [];

  constructor() {
    super('replay');
  }

  create(data: ReplayData): void {
    const s = services();
    const save: SaveData = structuredClone(data.save);
    const mem = memoryById(data.id);
    const area = mem ? mem.area : SCENE_AREA[data.id] ?? 'refuge';
    const built = area === 'grove' ? createGrove(save) : area === 'crossing' ? createCrossing(save, null) : area === 'stacks' ? createStacks(save) : createRefuge(save, null);
    const world = built.world;
    this.world = world;
    placeStory(area, world, save);
    const engine = new SecretEngine(save, world, area);
    const steps = mem ? mem.steps : (SCENES[data.id]?.steps ?? []);
    const [sx, sy] = mem ? [mem.at[0], mem.at[1] + 2] : firstSpot(steps, [world.map.w / 2, world.map.h / 2]);
    const at = world.findFreeNear(T(sx), T(sy) + 18, world.player.r) ?? { x: T(sx), y: T(sy) };
    world.player.x = world.player.px = at.x;
    world.player.y = world.player.py = at.y;
    const key = `replay_${area}`;
    this.keys = [`ground_${key}`, ...Array.from({ length: world.map.h }, (_, i) => `strip_${key}_${i}`)];
    this.view = new WorldRenderer(this, world, s.audio, key, area === 'crossing' || area === 'stacks' ? 'crossing' : 'grove');
    this.view.secrets.setDecor(decorFor(area, save));
    this.view.secrets.owned = () => [...world.player.owned];
    this.view.heartMend = save.story.archivist ? 1 : save.keys.length / 6;
    this.view.heartVein = save.story.choices.memory === 'keep';
    this.view.setScarf(save.cosmetic);
    this.view.promptsHidden = true;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, world.map.pixelW, world.map.pixelH);
    cam.setRoundPixels(true);
    cam.centerOn(T(sx), T(sy));
    this.camTarget = { x: T(sx), y: T(sy) };
    const scene = this;
    const director = new Director({
      scene: this,
      story: storyLayer(s.ui),
      ui: s.ui,
      audio: s.audio,
      save,
      world: () => world,
      persist: () => {},
      setCinematic: () => {},
      busyElsewhere: () => false,
      get camTarget() {
        return scene.camTarget;
      },
      set camTarget(v) {
        scene.camTarget = v;
      },
      stage: (st, skipped) => runStage({ scene: this, view: this.view, audio: s.audio, world, story: storyLayer(s.ui), save, engine, music: data.music }, st, skipped),
      heroAt: () => ({ x: world.player.x, y: world.player.y }),
    });
    const done = () => {
      director.destroy();
      s.audio.rain(false);
      s.audio.playTrack(data.music);
      this.scene.stop();
      data.onDone();
    };
    const play = mem ? director.playMemory(mem) : SCENES[data.id] ? director.play(SCENES[data.id]) : Promise.resolve();
    void play.then(done, done);
    this.events.once('shutdown', () => {
      this.view.secrets.destroy();
      for (const k of this.keys) if (this.textures.exists(k)) this.textures.remove(k);
    });
  }

  update(_t: number, delta: number): void {
    if (!this.view) return;
    this.view.sync(1, Math.min(delta, 100) / 1000);
    const cam = this.cameras.main;
    const tgt = this.camTarget ?? { x: this.world.player.x, y: this.world.player.y - 8 };
    cam.centerOn(Math.round(tgt.x), Math.round(tgt.y));
  }
}
