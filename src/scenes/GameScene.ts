import Phaser from 'phaser';
import { DT, TILE } from '../config/balance.ts';
import { lerp } from '../core/math.ts';
import { services, type Services } from '../game/services.ts';
import { WorldRenderer } from '../render/WorldRenderer.ts';
import { curatedFusions, ECHOES, fusionId, getFusion } from '../sim/echo/data.ts';
import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import type { GameEvent } from '../sim/World.ts';
import { createGrove, type Grove } from '../world/grove.ts';

const STEP_MS = DT * 1000;

/**
 * Hosts one area. Runs the simulation at a fixed 60 ticks/s (identical on 60, 144 or
 * 165 Hz displays), renders with interpolation, and turns simulation events into
 * UI, audio, saves and telemetry.
 */
export class GameScene extends Phaser.Scene {
  private s!: Services;
  private grove!: Grove;
  private view!: WorldRenderer;
  private acc = 0;
  private menuOpen = false;
  private hidden = false;
  private dying = false;
  /** Serialises reveal cards so they never overlap. */
  private beats: Promise<void> = Promise.resolve();
  private beatsPending = 0;
  private hintsShown = new Set<string>();
  private introT = -1;
  private moved = false;
  private lastHintAt = -99;
  private saveTimer = 0;
  private camX = 0;
  private camY = 0;
  private lastObjective = '';

  constructor() {
    super('game');
  }

  create(): void {
    this.s = services();
    const { save, input, ui, audio, cg, tele, params, debug } = this.s;
    this.grove = createGrove(save);
    const world = this.grove.world;

    if (debug) {
      // QA shortcuts: ?debug=1&echoes=ember,blink&at=40,20
      const ids = (params.get('echoes') ?? '').split(',').filter((x): x is EchoId => (ALL_ECHOES as readonly string[]).includes(x));
      for (const id of ids) world.player.grantEcho(id);
      const at = params.get('at')?.split(',').map(Number);
      if (at && at.length === 2) world.player.respawn(at[0] * TILE + 8, at[1] * TILE + 8, world);
      (window as unknown as { __echoborn: unknown }).__echoborn = { scene: this, world, grove: this.grove, save };
    }

    this.view = new WorldRenderer(this, world, audio);
    this.view.shakeEnabled = save.settings.shake;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, world.map.pixelW, world.map.pixelH);
    cam.setRoundPixels(true);
    this.camX = world.player.x;
    this.camY = world.player.y;
    cam.centerOn(this.camX, this.camY);

    // pointer → input
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) input.pointerMove(p.x, p.y);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) input.pointerButton(p.button, true);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) input.pointerButton(p.button, false);
    });

    input.onUiAction = (a) => (a === 'pause' ? this.togglePause() : this.toggleCodex());
    input.onAnyInput = () => tele.mark('firstInput');
    ui.onCodexClick = () => this.toggleCodex();
    ui.onPauseClick = () => this.togglePause();
    ui.onModal = (open) => {
      tele.menuOpen(open);
      if (!open) this.menuOpen = false;
      this.syncGameplayState();
    };
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      audio.setPaused(this.hidden);
      // CrazyGames handles focus loss itself (no gameplayStop here, per the SDK docs); only local input follows
      input.enabled = !this.paused;
      if (this.hidden) {
        input.releaseAll();
        this.s.store.flush();
      }
    });

    audio.playTrack('grove');
    if (!save.intro) this.introT = 0;
    else ui.hint('Welcome back.', 2500);
    cg.loadingStop();
    tele.mark('firstFrame');
    this.syncGameplayState();
    this.events.on('shutdown', () => this.s.store.flush());
  }

  private get paused(): boolean {
    return this.s.ui.modal || this.menuOpen || this.hidden;
  }

  private syncGameplayState(): void {
    if (this.paused) this.s.cg.gameplayStop();
    else this.s.cg.gameplayStart();
    this.s.input.enabled = !this.paused;
  }

  // ------------------------------------------------------------------ loop

  update(_time: number, delta: number): void {
    const { input, ui, tele, audio } = this.s;
    const world = this.grove.world;
    const dt = Math.min(delta, 100) / 1000;
    tele.frame(dt, !this.paused);

    if (!this.paused) {
      this.acc += Math.min(delta, 250);
      let steps = 0;
      while (this.acc >= STEP_MS && steps < 8) {
        const cam = this.cameras.main;
        const ptr = input.pointerScreen;
        const aim = ptr ? cam.getWorldPoint(ptr.x, ptr.y) : null;
        const inp = input.consume(aim ? { x: aim.x, y: aim.y } : null);
        if (!this.moved && (inp.moveX || inp.moveY)) {
          this.moved = true;
          tele.mark('firstMove');
        }
        world.step(inp);
        this.acc -= STEP_MS;
        steps++;
        this.drainEvents();
        if (this.paused) break;
      }
      if (steps === 8) this.acc = 0; // never spiral after a long stall
      this.s.save.stats.playTime += dt;
      this.tickIntro(dt);
      this.contextHints();
    }

    this.view.sync(this.paused ? 1 : this.acc / STEP_MS, this.paused ? 0 : dt);
    this.followCamera(dt);

    const p = world.player;
    const objective = world.objective?.text ?? null;
    if (objective && objective !== this.lastObjective) {
      this.lastObjective = objective;
      tele.objective(objective);
    }
    ui.hud({
      hp: p.hp,
      maxHp: p.maxHp,
      res: p.resonance,
      resMax: 100,
      cost: p.currentCost(),
      slots: p.slots,
      cd: p.echoCd > 0 ? p.echoCd / p.echoCdMax : 0,
      objective: this.introT >= 0 && this.introT < 2 ? null : objective,
      canInteract: p.interactTarget(world) !== null,
    });
    const fighting = world.enemies.some((e) => e.active && !e.dead);
    audio.setIntensity(fighting ? 1 : 0);

    this.saveTimer += dt;
    if (this.saveTimer > 15) {
      this.saveTimer = 0;
      this.persist();
    }
    if (this.s.debug) {
      ui.debug(`fps ${Math.round(this.game.loop.actualFps)}  tick ${world.tick}\nplayer ${(p.x / TILE).toFixed(1)},${(p.y / TILE).toFixed(1)}  enemies ${world.enemies.length}  fx ${world.effects.length}`);
    }
  }

  private followCamera(dt: number): void {
    const cam = this.cameras.main;
    const p = this.grove.world.player;
    const ptr = this.s.input.pointerScreen;
    let lx = 0;
    let ly = 0;
    if (ptr && this.s.input.usingPointer) {
      // lean slightly toward the cursor so you see more of where you aim
      lx = Math.max(-24, Math.min(24, (ptr.x - cam.width / 2) * 0.12));
      ly = Math.max(-16, Math.min(16, (ptr.y - cam.height / 2) * 0.12));
    }
    const k = 1 - Math.exp(-dt * 9);
    this.camX = lerp(this.camX, p.x + lx, k);
    this.camY = lerp(this.camY, p.y - 8 + ly, k);
    cam.centerOn(this.camX, this.camY);
  }

  // ------------------------------------------------------------------ events

  private drainEvents(): void {
    const world = this.grove.world;
    if (!world.events.length) return;
    const evs = world.events.splice(0);
    for (const e of evs) this.onEvent(e);
  }

  private onEvent(e: GameEvent): void {
    const { save, tele, ui, cg, audio } = this.s;
    const p = this.grove.world.player;
    switch (e.t) {
      case 'attack':
        tele.mark('firstAttack');
        break;
      case 'cast': {
        save.stats.casts++;
        tele.mark('firstCast');
        if (e.infusion) tele.fusion(fusionId(e.carrier, e.infusion));
        break;
      }
      case 'castFailed':
        ui.denied();
        if (e.reason === 'resonance') this.hintOnce('resonance', 'Not enough resonance. It refills over time, faster with every strike that lands.');
        break;
      case 'echoGained':
        tele.mark('firstEcho');
        if (e.id === 'mirror') tele.mark('mirrorTaken');
        audio.play('echoGained');
        this.queueBeat(() => this.onEchoGained(e.id));
        break;
      case 'echoOverflow':
        ui.hint(`${ECHOES[e.id].name} echo absorbed: resonance and health restored.`, 2500);
        break;
      case 'enemyKilled':
        save.stats.kills++;
        if (e.kind === 'emberling') tele.mark('emberlingKilled');
        break;
      case 'playerHurt':
        break;
      case 'playerDied':
        this.onDeath();
        break;
      case 'checkpoint': {
        const first = !save.lanterns.includes(`${e.id}`);
        save.checkpoint = { x: e.x, y: e.y };
        if (first) save.lanterns.push(e.id);
        this.persist(true);
        if (first) this.hintOnce('lantern', 'Lantern lit. If you fall, you will wake here with full health.');
        break;
      }
      case 'puzzleSolved':
        if (!save.puzzles.includes(e.id)) save.puzzles.push(e.id);
        this.persist(true);
        if (e.id === 'shrineGate') ui.hint('The barrier dissolves.', 2500);
        break;
      case 'hint':
        ui.hint(e.text, 5000);
        break;
      case 'encounterStart':
        if (e.id === 'ember') this.hintOnce('combat', '{attack} to strike. {dodge} to dodge through attacks: red markers show where they land.', 7000);
        if (e.id === 'meadow' && p.slots[0]) this.hintOnce('meadow', 'Skitterlings flash red before they lunge. Dodge, then strike back.', 6000);
        if (e.id === 'hollow') this.hintOnce('hollow', 'Thudhorns charge in straight lines. Sidestep and let it slam into the rocks: a stunned Thudhorn takes extra damage.', 8000);
        break;
      case 'encounterClear':
        if (!save.encounters.includes(e.id)) save.encounters.push(e.id);
        if (e.id === 'meadow') tele.mark('meadowClear');
        if (e.id === 'hollow') {
          tele.mark('hollowClear');
          cg.happytime();
        }
        this.persist(true);
        break;
      case 'groveComplete':
        save.completed = true;
        tele.mark('groveComplete');
        this.persist(true);
        cg.happytime();
        this.view.victoryPose();
        this.queueBeat(async () => {
          const found = curatedFusions().filter((f) => save.fusions.includes(fusionId(f.carrier, f.infusion))).length;
          await ui.complete({ time: save.stats.playTime, kills: save.stats.kills, deaths: save.stats.deaths, fusions: found, totalFusions: curatedFusions().length });
        });
        break;
    }
  }

  private queueBeat(fn: () => Promise<void>): void {
    this.beatsPending++;
    this.grove.world.player.frozen = true;
    this.beats = this.beats
      .then(fn)
      .catch((err) => console.error(err))
      .finally(() => {
        this.beatsPending--;
        if (this.beatsPending === 0) this.grove.world.player.frozen = false;
      });
  }

  private async onEchoGained(id: EchoId): Promise<void> {
    const { ui, save } = this.s;
    const p = this.grove.world.player;
    await ui.echoGained(id);
    // a full Resonator: ask where the new echo goes
    if (!p.slots.includes(id)) {
      const where = await ui.askEquip(id, p.slots);
      if (where !== null) p.slots[where] = id;
    }
    save.owned = [...p.owned];
    save.slots = [p.slots[0], p.slots[1]];
    this.persist(true);
    await this.checkFusionDiscovery();
    const tips: Record<EchoId, string> = {
      ember: '{echo} casts Ember. Those brambles look dry.',
      blink: 'Order matters. {swap} puts Blink first: then {echo} steps toward your aim, even across fracture gaps.',
      pulse: 'Pulse shoves heavy things. That boulder would fit the plate by the gate.',
      mirror: 'With Mirror first, the faint trail shows what your double will replay. Wait on one plate, walk to the other, then cast.',
      thorn: 'Thorn first raises a wall that enemies and crystal shots cannot pass. Soil sockets hold down when roots grow on them.',
      anchor: 'Anchor first fires a chain: it roots the first enemy it bites, and stops drifting slabs dead.',
      orbit: 'Orbit first gives you two cores that strike enemies and swat bombs and shards out of the air.',
      recall: 'Recall first throws a disc that flies back along its own path. It also returns fallen things to where they were.',
    };
    ui.hint(tips[id], 9000);
  }

  /** Reveals the equipped pair the first time it exists. Modal only out of combat. */
  private async checkFusionDiscovery(): Promise<void> {
    const { ui, save, cg, tele, audio } = this.s;
    const p = this.grove.world.player;
    const [a, b] = p.slots;
    if (!a || !b) return;
    const id = fusionId(a, b);
    if (save.fusions.includes(id)) return;
    save.fusions.push(id);
    this.persist(true);
    tele.mark('firstFusion');
    audio.play('fusion');
    this.view.fusionBloom(parseInt(ECHOES[b].color.slice(1), 16));
    if (save.fusions.length === 1) cg.happytime();
    const fighting = this.grove.world.enemies.some((e) => e.active && !e.dead);
    if (fighting) ui.hint(`New fusion: ${getFusion(a, b).name}. ${getFusion(a, b).text}`, 4000);
    else await ui.fusionReveal(a, b);
  }

  private contextHints(): void {
    const world = this.grove.world;
    const p = world.player;
    const now = world.time;
    // swapping order can create a new fusion at any time
    if (p.slots[0] && p.slots[1] && !this.s.save.fusions.includes(fusionId(p.slots[0], p.slots[1])) && this.beatsPending === 0) {
      this.queueBeat(() => this.checkFusionDiscovery());
    }
    if (this.s.save.slots[0] !== p.slots[0] || this.s.save.slots[1] !== p.slots[1]) {
      this.s.save.slots = [p.slots[0], p.slots[1]];
    }
    if (now - this.lastHintAt < 12) return;
    // at the fracture gap without Blink first
    if (p.owned.has('blink') && p.slots[0] !== 'blink' && p.x > 28 * TILE && p.x < 32 * TILE && p.y > 16 * TILE && p.y < 24 * TILE && world.objective?.text === 'Cross the fracture') {
      this.lastHintAt = now;
      this.s.ui.hint('{swap} puts Blink first. Aim across the gap and press {echo}.', 6000);
    }
    // the boulder needs Pulse first
    if (p.owned.has('pulse') && p.slots[0] !== 'pulse' && world.objective?.text === 'Push the boulder onto the plate' && Math.abs(p.x - 44 * TILE) < 60 && p.y > 15 * TILE) {
      this.lastHintAt = now;
      this.s.ui.hint('Put Pulse first (open the codex with {codex}), stand below the boulder and cast.', 6000);
    }
    if (p.owned.has('mirror') && world.objective?.text === 'Hold both plates at once' && p.y < 6 * TILE && p.slots[0] !== 'mirror') {
      this.lastHintAt = now;
      this.s.ui.hint('Put Mirror first in the codex ({codex}): your double replays your last 4 seconds.', 6000);
    }
  }

  private hintOnce(key: string, text: string, ms = 5500): void {
    if (this.hintsShown.has(key)) return;
    this.hintsShown.add(key);
    this.s.ui.hint(text, ms);
  }

  private tickIntro(dt: number): void {
    if (this.introT < 0) return;
    const prev = this.introT;
    this.introT += dt;
    const g = this.grove;
    const at = (t: number) => prev < t && this.introT >= t;
    if (at(0.7)) {
      g.world.fx.push({ t: 'rift', x: g.rift.x, y: g.rift.y });
      g.world.fx.push({ t: 'sfx', id: 'rift' });
      g.world.shake(4, 0.5);
      this.s.save.intro = true;
      this.persist();
    }
    if (at(2)) this.s.ui.hint('The Fracture is spreading. Follow the light north.', 5000);
    if (at(6.5) && !this.moved) this.s.ui.hint('{move} to move.', 5000);
    if (this.introT > 8) this.introT = -1;
  }

  // ------------------------------------------------------------------ death

  private onDeath(): void {
    if (this.dying) return;
    this.dying = true;
    const { ui, save, tele } = this.s;
    save.stats.deaths++;
    tele.death();
    ui.fade(true, 'The echo fades...');
    this.time.delayedCall(700, () => {
      const g = this.grove;
      g.onPlayerDied();
      const cp = save.checkpoint ?? g.start;
      g.world.player.respawn(cp.x, cp.y, g.world);
      this.camX = cp.x;
      this.camY = cp.y;
      ui.fade(false);
      ui.hint('Resonance restored. The creatures here have reset.', 3500);
      this.dying = false;
      this.persist(true);
    });
  }

  // ------------------------------------------------------------------ menus

  private togglePause(): void {
    const { ui } = this.s;
    if (ui.modal) {
      if (this.menuOpen) ui.closeModal();
      return;
    }
    this.menuOpen = true;
    this.s.audio.play('ui');
    ui.pause({
      resume: () => ui.closeModal(),
      codex: () => {
        ui.closeModal();
        this.toggleCodex();
      },
      settings: () => this.openSettings(),
    });
  }

  private toggleCodex(): void {
    const { ui, save } = this.s;
    if (ui.modal) {
      if (this.menuOpen) ui.closeModal();
      return;
    }
    this.menuOpen = true;
    const p = this.grove.world.player;
    this.s.audio.play('ui');
    ui.codex(p.owned, p.slots, new Set(save.fusions), (slots) => {
      p.slots = slots;
      save.slots = [slots[0], slots[1]];
      this.s.audio.play('uiOk');
      this.persist();
    });
  }

  private openSettings(): void {
    const { ui, save, audio, input, store } = this.s;
    ui.closeModal();
    this.menuOpen = true;
    ui.settings(
      save.settings,
      (st) => {
        audio.setVolumes(st.music, st.sfx);
        input.setBindings(st.bindings);
        this.view.shakeEnabled = st.shake;
        this.persist();
      },
      () => {
        store.wipe();
        location.reload();
      },
      () => {
        ui.closeModal();
        this.togglePause();
      },
    );
  }

  private persist(immediate = false): void {
    const { save, store } = this.s;
    const p = this.grove.world.player;
    save.owned = [...p.owned];
    save.slots = [p.slots[0], p.slots[1]];
    store.save(save, immediate);
  }
}
