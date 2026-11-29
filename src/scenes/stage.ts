/**
 * The Phase 7 "stage" commands of a story scene (src/story/script.ts StageCmd): weather,
 * light, visions, the hero taking a step. Shared by the game scene and by the Archive's
 * replays, so a scene looks the same both times.
 */
import type Phaser from 'phaser';
import type { Audio, MusicTrack } from '../audio/Audio.ts';
import type { SaveData } from '../game/save.ts';
import { N } from '../i18n/mark.ts';
import type { WorldRenderer } from '../render/WorldRenderer.ts';
import type { VistaInfo } from '../render/SecretsView.ts';
import type { SecretEngine } from '../secrets/engine.ts';
import { CHORUS_VOICE, chorusSlots } from '../secrets/layout.ts';
import { hasFlag } from '../secrets/state.ts';
import { ECHOES } from '../sim/echo/data.ts';
import { ALL_ECHOES } from '../sim/echo/types.ts';
import { Villager } from '../sim/refuge.ts';
import { EchoTarget, Sleeper } from '../sim/secrets.ts';
import { StoryNpc } from '../sim/story.ts';
import type { World } from '../sim/World.ts';
import type { Step } from '../story/script.ts';
import type { StoryUI } from '../ui/StoryUI.ts';
import { emoteTexture } from './Director.ts';

export interface StageCtx {
  scene: Phaser.Scene;
  view: WorldRenderer;
  audio: Audio;
  world: World;
  story: StoryUI;
  save: SaveData;
  engine: SecretEngine | null;
  music: MusicTrack;
}

const T = (t: number) => t * 16 + 8;
const heartBefore = new WeakMap<WorldRenderer, number>();

/** The three places "A World Remembered" shows, each with what the player changed there. */
export function vistaInfo(i: number, s: SaveData): VistaInfo {
  // the Ninth Echo's vision (C6): places you know, as they would be if the Fracture had never happened
  if (i === 10)
    return {
      area: 'crossing',
      at: [32, 41],
      whole: true,
      sprites: [
        { frame: 'npcCarto0', tex: 'refuge', at: [32, 38.6] },
        { frame: 'npcKid0', tex: 'refuge', at: [31.6, 40.2] },
        { frame: 'keeper0', tex: 'chars', at: [34.6, 43] },
        { frame: 'npcScribe0', tex: 'refuge', at: [28.4, 43.4] },
        { frame: 'oldLanternOn', at: [30.2, 42.4], glow: 0xffc070 },
      ],
      title: N('The Crossing, whole'),
      sub: N('Seven bridges over the river, and nobody falling.'),
    };
  if (i === 11)
    return {
      area: 'grove',
      at: [44, 8],
      sprites: [
        { frame: 'cottageA', tex: 'refuge', at: [39.6, 6.4] },
        { frame: 'cottageB', tex: 'refuge', at: [48.6, 6.6] },
        { frame: 'oldLanternOn', at: [41, 6.2], glow: 0xffc070 },
        { frame: 'oldLanternOn', at: [47, 6.2], glow: 0xffc070 },
        { frame: 'child0', tex: 'chars', at: [43, 9.6] },
        { frame: 'npcKid0', tex: 'refuge', at: [45.4, 9.2] },
        { frame: 'keeper0', tex: 'chars', at: [44.2, 7.2] },
      ],
      title: N('Hollowmere'),
      sub: N('The village under the Grove, its lanterns lit.'),
    };
  if (i === 0) {
    const lit = hasFlag(s, 'tree.lit');
    return {
      area: 'grove',
      at: [13, 31],
      sprites: [{ frame: 'giantTree', at: [13, 33.3] }, ...(lit ? [{ frame: 'lanternOldOn', at: [14.4, 29.6] as [number, number], glow: 0xffc070 }] : [])],
      title: N('The Hollow Tree'),
      sub: lit ? N('A lantern burns inside it again.') : N('Whispering Grove'),
    };
  }
  if (i === 1) {
    const run = hasFlag(s, 'open:crossing.clockdoor');
    return { area: 'crossing', at: [18, 44], sprites: [{ frame: 'clockTower', at: [19, 44], glow: run ? 0xe8cf7e : undefined }], title: N('The Clock That Never Moves'), sub: run ? N('Its hands move again.') : N('Shattered Crossing') };
  }
  if (hasFlag(s, 'pond.held'))
    return { area: 'grove', at: [38, 34], sprites: [35, 36, 37, 38, 39, 40, 41].map((x) => ({ frame: 'plankTile', at: [x, 33.5] as [number, number] })), title: N('The Silent Pond'), sub: N('The bridge it remembered is still there.') };
  return { area: 'crossing', at: [45, 45], sprites: [{ frame: 'table', at: [45.5, 45.3] }, { frame: 'chair', at: [44.3, 45.5] }, { frame: 'cup', at: [45.6, 44.6] }], title: N('The Frozen Dinner'), sub: N('The table is still set.') };
}

export function runStage(ctx: StageCtx, st: Extract<Step, { k: 'stage' }>, skipped: boolean): Promise<void> | void {
  const { view, audio, world } = ctx;
  const sv = view.secrets;
  switch (st.cmd) {
    case 'silence':
      audio.stopMusic();
      return;
    case 'rain':
      if (!skipped) sv.rainOn();
      return;
    case 'rainFreeze':
      sv.rainFreeze();
      audio.rain(false);
      return;
    case 'rainResume':
      sv.rainResume();
      if (sv.raining) audio.rain(true);
      return;
    case 'flash':
      if (!skipped && st.v !== undefined) sv.flash(st.v, st.s ?? 0.5);
      return;
    case 'grade': {
      const on = st.v === 1;
      sv.grade(on);
      // the world that never broke: the Heart is whole and bright
      if (on && !heartBefore.has(view)) {
        heartBefore.set(view, view.heartMend);
        view.heartMend = 1;
      } else if (!on && heartBefore.has(view)) {
        view.heartMend = heartBefore.get(view)!;
        heartBefore.delete(view);
      }
      return;
    }
    case 'shatter':
      if (!skipped) sv.shatter();
      return;
    case 'orbitEchoes':
      sv.orbitEchoes(st.v === 1 && !skipped);
      return;
    case 'vista':
      if (skipped) return;
      sv.showVista(vistaInfo(st.v ?? 0, ctx.save), (title, sub) => void ctx.story.subtitle({ who: 'voice', text: sub, name: title }, 2.6));
      return;
    case 'vistaOff':
      sv.showVista(null, () => {});
      return;
    case 'shaft':
      sv.shaft(T(st.x ?? 0), T(st.y ?? 0) - 24, st.v === 1 && !skipped);
      return;
    case 'heroTo': {
      const p = world.player;
      const tx = T(st.x ?? 0);
      const ty = T(st.y ?? 0);
      p.facing = Math.atan2(ty - p.y, tx - p.x);
      if (skipped || (st.s ?? 0) <= 0.06) {
        p.x = p.px = tx;
        p.y = p.py = ty;
        return;
      }
      const o = { x: p.x, y: p.y };
      return new Promise((done) => {
        ctx.scene.tweens.add({
          targets: o,
          x: tx,
          y: ty,
          duration: (st.s ?? 0.5) * 1000,
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            p.x = p.px = o.x;
            p.y = p.py = o.y;
          },
          onComplete: () => done(),
        });
      });
    }
    case 'distort':
      if (!skipped) sv.distort(T(st.x ?? 0), T(st.y ?? 0));
      return;
    case 'reflection':
      sv.reflectionOn(st.v === 1 && !skipped, { x: T(4), y: T(29) - 8 });
      return;
    case 'heartSing':
      if (skipped) return;
      sv.heartSing();
      audio.tune('heart');
      for (const q of world.props) if (q instanceof Villager) q.facing = q.x < T(25) ? 1 : -1;
      return;
    case 'mushDance':
      if (skipped) return;
      sv.mushDance();
      audio.tune('mushrooms');
      return;
    case 'sleeperWake':
      for (const q of world.props) if (q instanceof Sleeper && q.wakeT < 0) q.wakeT = 0;
      return;
    case 'cupDown':
      sv.setCupDown(true);
      return;
    case 'crack':
      if (!skipped) sv.crack(T(st.x ?? 0), T(st.y ?? 0));
      return;
    case 'sealOpen':
      ctx.engine?.openSeal();
      return;
    case 'clockRun':
      if (!skipped) sv.clockRun();
      return;
    case 'notes':
      if (!skipped) audio.tune('singer');
      return;
    case 'chorus': {
      // the eight voices sing in turn, each in its echo's colour; then the ninth place almost lights
      if (skipped) return;
      const slots = chorusSlots();
      sv.chorusLive = true;
      const step = 0.42;
      return new Promise((done) => {
        ALL_ECHOES.forEach((id, i) =>
          ctx.scene.time.delayedCall(i * step * 1000, () => {
            if (!sv.chorusLive) return;
            const x = T(slots[i][0]);
            const y = T(slots[i][1]);
            audio.note(CHORUS_VOICE[id], x, y);
            sv.note(x, y - 14, 0, parseInt(ECHOES[id].color.slice(1), 16));
          }),
        );
        ctx.scene.time.delayedCall((ALL_ECHOES.length * step + 0.4) * 1000, () => {
          if (sv.chorusLive) sv.ninthGhost(T(slots[8][0]), T(slots[8][1]));
        });
        ctx.scene.time.delayedCall((ALL_ECHOES.length * step + 2.2) * 1000, () => done());
      });
    }
    case 'bells':
      // both bells swing; everyone in the Refuge turns towards the plaza
      if (skipped) return;
      emoteTexture(ctx.scene);
      for (const q of world.props) {
        if (q instanceof EchoTarget && q.sid.startsWith('bell.')) {
          q.litT = 1.8;
          audio.play('bell', q.x, q.y);
        } else if (q instanceof Villager || q instanceof StoryNpc) {
          q.facing = q.x < T(25.3) ? 1 : -1;
          sv.bubble(q.x, q.y - 26, '!');
        }
      }
      return;
    case 'reset':
      sv.reset();
      if (heartBefore.has(view)) {
        view.heartMend = heartBefore.get(view)!;
        heartBefore.delete(view);
      }
      return;
  }
}
