import Phaser from 'phaser';
import { N } from '../i18n/mark.ts';
import { DT, TILE } from '../config/balance.ts';
import { lerp } from '../core/math.ts';
import type { SavedArea } from '../game/save.ts';
import { services, type Services } from '../game/services.ts';
import { WorldRenderer } from '../render/WorldRenderer.ts';
import { allFusions, ECHOES, fusionId } from '../sim/echo/data.ts';
import { ALL_ECHOES, type EchoId } from '../sim/echo/types.ts';
import type { GameEvent } from '../sim/World.ts';
import type { Area, AreaId } from '../world/area.ts';
import { createCrossing } from '../world/crossing.ts';
import { createGrove } from '../world/grove.ts';
import { addTraining, createRefuge } from '../world/refuge.ts';
import { L } from '../i18n/index.ts';
import { buyUnlock, dailyPlan, dateKey, stacksOpen } from '../game/meta.ts';
import { ALL_MODES, type ModeId } from '../game/save.ts';
import { makePlan, tableSeed, type ExpeditionPlan } from '../world/expedition/plan.ts';
import { archive, confirm, expeditionTable, heartShop, say, storyPages } from '../ui/RefugeUI.ts';
import { createStacks } from '../world/stacks.ts';
import { ENEMY_FACTORY } from '../sim/enemies.ts';
import { createExpedition, type ExpeditionArea } from '../world/expedition/expedition.ts';
import { completeChallenge, completeRun, failRun, MODES, BOSS_SHARDS, claim, canBuy, UNLOCKS, CHALLENGES, type RunSummary } from '../game/meta.ts';
import { enableResidue } from '../sim/residue.ts';
import { Altar } from '../sim/runProps.ts';
import { results, rewardChoice, surgeChoice } from '../ui/RunUI.ts';
import { MAX_RUN_MODS, RUN_MODS } from '../sim/runmods.ts';
import { Director } from './Director.ts';
import type { StoryUI } from '../ui/StoryUI.ts';
import { storyLayer } from '../ui/storyLayer.ts';
import { journal } from '../ui/JournalUI.ts';
import { placeStory, pendingAutoMemory } from '../story/place.ts';
import { idleLine, memoryById, SCENES, TALKS, villagerLineV6 } from '../story/script.ts';
import { choiceOf, hasSeen, markSeen } from '../story/state.ts';
import { Keepsake, MemoryEcho, StoryNpc } from '../sim/story.ts';
import { lyraSpot } from '../story/place.ts';
import { meet } from '../story/state.ts';
import { SecretEngine, type SecretAction } from '../secrets/engine.ts';
import { calmIn, CHORUS_AT, CHORUS_VOICE, decorFor } from '../secrets/layout.ts';
import { visit } from '../secrets/state.ts';
import { secretTalk } from '../secrets/talks.ts';
import { chainToast, foundToast, relicToast } from '../ui/SecretsUI.ts';
import { collection } from '../ui/SecretsUI.ts';
import { secretById } from '../secrets/data.ts';
import { unlockDef } from '../game/meta.ts';
import { runStage, type StageCtx } from './stage.ts';
import { ReplayScene } from './ReplayScene.ts';

const STEP_MS = DT * 1000;
const NEW_ECHOES: readonly EchoId[] = ['thorn', 'anchor', 'orbit', 'recall'];

export interface SceneData {
  area?: AreaId;
  /** Area the player walked in from (decides the arrival point). */
  from?: AreaId | null;
  /** The expedition to build (area 'expedition'). */
  plan?: ExpeditionPlan;
  runId?: number;
  /** Play the Heart Crystal mending (after the Archivist falls for the first time). */
  ending?: boolean;
  /** How mended the Heart looked before the ending (so the sequence shows the change). */
  mendFrom?: number;
  /** Straight after the prologue: Ilo opens her eyes. */
  awaken?: boolean;
}

let visibilityHooked = false;
let storyUI: StoryUI | null = null;
/** A language picked during an expedition: applied (page reload) on the way back to the Refuge. */
let pendingLocaleReload = false;

export function createArea(id: AreaId, s: Services, from: AreaId | null, data: SceneData = {}): Area {
  switch (id) {
    case 'crossing':
      return createCrossing(s.save, from === 'grove' || from === 'refuge' ? from : null);
    case 'expedition': {
      // QA: ?area=expedition&mode=lost&seed=123 builds a run directly
      const plan = data.plan ?? makePlan((s.params.get('mode') as ModeId) || 'hunt', Number(s.params.get('seed') ?? 1));
      return createExpedition(s.save, plan, data.runId ?? 0);
    }
    case 'stacks':
      return createStacks(s.save);
    case 'refuge':
      return createRefuge(s.save, from);
    default:
      return createGrove(s.save, from === 'crossing' ? 'crossing' : null);
  }
}

/**
 * Hosts one area. Runs the simulation at a fixed 60 ticks/s (identical on 60, 144 or
 * 165 Hz displays), renders with interpolation, and turns simulation events into
 * UI, audio, saves and telemetry. Moving to another area restarts the scene.
 */
export class GameScene extends Phaser.Scene {
  private s!: Services;
  private area!: Area;
  private view!: WorldRenderer;
  private acc = 0;
  private menuOpen = false;
  private hidden = false;
  private dying = false;
  private leaving = false;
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
  /** A card that must be answered is open (results, story, altar): Pause and Codex leave it alone. */
  private mustAnswer = false;
  /** A story scene is playing: the simulation waits, the camera belongs to the Director. */
  private cinematic = false;
  private director!: Director;
  private camTarget: { x: number; y: number } | null = null;
  /** Phase 7: what the secrets of this area mean (null in expeditions). */
  private secrets: SecretEngine | null = null;
  /** Secret scenes waiting for a fight to end (a story scene never interrupts combat). */
  private pendingScenes: { kind: 'memory' | 'scene'; id: string }[] = [];
  private snoreT = 0;
  /** The Ninefold Seal's distant melody: next note and when. */
  private humT = 0;
  /** Seconds to the Chorus Crystal's next note. */
  private chorusT = 0;
  private humStep = 0;
  /** The secret scene playing now (a second request for it is ignored). */
  private secretPlaying: string | null = null;
  /** Relic, secret and mystery notices, one after another (they share one toast). */
  private toasts: (() => void)[] = [];
  private toastBusy = false;

  constructor() {
    super('game');
  }

  /** Phaser reuses the scene instance on restart: every per-run field is reset here. */
  private resetFields(): void {
    this.acc = 0;
    this.menuOpen = false;
    this.dying = false;
    this.leaving = false;
    this.beats = Promise.resolve();
    this.beatsPending = 0;
    this.hintsShown = new Set();
    this.introT = -1;
    this.moved = false;
    this.lastHintAt = -99;
    this.saveTimer = 0;
    this.lastObjective = '';
    this.mustAnswer = false;
    this.cinematic = false;
    this.camTarget = null;
    this.secrets = null;
    this.pendingScenes = [];
    this.snoreT = 0;
    this.secretPlaying = null;
    this.toasts = [];
    this.toastBusy = false;
  }

  create(data: SceneData = {}): void {
    this.resetFields();
    this.s = services();
    const { save, input, ui, audio, cg, tele, params, debug } = this.s;
    const qaRaw = debug ? params.get('area') : null;
    const qa = qaRaw && (['grove', 'crossing', 'refuge', 'expedition', 'stacks'] as string[]).includes(qaRaw) ? (qaRaw as AreaId) : null;
    let areaId: AreaId = data.area ?? (qa ?? save.area);
    // the Archivist fell but its ending never played (the page closed during the story pages
    // or the mending): finish it at home on the next load
    if (save.story.archivist && !save.story.ending && (areaId === 'stacks' || areaId === 'refuge') && !data.ending) {
      areaId = 'refuge';
      data = { ...data, area: 'refuge', ending: true };
    }
    save.area = areaId === 'expedition' ? 'refuge' : areaId;
    this.area = createArea(areaId, this.s, data.from ?? null, data);
    const world = this.area.world;
    if (areaId === 'refuge') enableResidue(world);
    if (areaId !== 'expedition') placeStory(areaId, world, save);
    // Phase 7: count the visit (the Following Wisp moves with it), then place the secrets
    if (areaId === 'grove' || areaId === 'crossing' || areaId === 'refuge') visit(save, areaId);
    this.secrets = areaId !== 'expedition' ? new SecretEngine(save, world, areaId) : null;
    storyUI = storyLayer(ui);
    const host = this;
    this.director = new Director({
      scene: this,
      story: storyUI,
      ui,
      audio,
      save,
      world: () => host.area.world,
      persist: () => host.persist(true),
      setCinematic: (on) => host.setCinematic(on),
      busyElsewhere: () => ui.modal || host.menuOpen || host.leaving,
      get camTarget() {
        return host.camTarget;
      },
      set camTarget(v) {
        host.camTarget = v;
      },
      stage: (st, skipped) => runStage(host.stageCtx(), st, skipped),
      heroAt: () => ({ x: host.area.world.player.x, y: host.area.world.player.y }),
    });
    if (areaId === 'stacks') tele.mark('stacksEnter');

    if (debug) {
      // QA shortcuts: ?debug=1&echoes=ember,blink&at=40,20&area=crossing
      const ids = (params.get('echoes') ?? '').split(',').filter((x): x is EchoId => (ALL_ECHOES as readonly string[]).includes(x));
      for (const id of ids) world.player.grantEcho(id);
      const at = params.get('at')?.split(',').map(Number);
      if (at && at.length === 2 && !data.from) world.player.respawn(at[0] * TILE + 8, at[1] * TILE + 8, world);
      (window as unknown as { __echoborn: unknown }).__echoborn = { scene: this, world, area: this.area, save, grove: this.area };
    }

    const shattered = areaId === 'expedition' && (this.area as ExpeditionArea).plan.env === 'shattered';
    this.view = new WorldRenderer(this, world, audio, areaId, areaId === 'crossing' || areaId === 'stacks' || shattered ? 'crossing' : 'grove');
    this.view.heartMend = data.ending ? (data.mendFrom ?? 0.5) : save.story.archivist ? 1 : save.keys.length / 6;
    this.view.setScarf(save.cosmetic);
    this.view.heartVein = choiceOf(save, 'memory') === 'keep';
    this.view.shakeEnabled = save.settings.shake;
    this.view.onBossIntro = (name) => ui.banner(name);
    this.view.secrets.setDecor(decorFor(areaId, save));
    // after the area's boss the Fracture is quieter here: thinner mist, gentler drift
    this.view.setCalm(calmIn(areaId, save), true);
    this.view.secrets.owned = () => [...this.area.world.player.owned];
    this.view.secrets.onRainEnd = () => {
      audio.rain(false);
      if (!this.cinematic) audio.playTrack(this.area.music);
    };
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
    ui.onLocaleChange = (l) => {
      // every label is rebuilt in the new language: save, then reload where you are.
      // During an expedition a reload would abandon the run: the change waits for the Refuge.
      save.settings.locale = l;
      this.persist(true);
      this.s.store.flush();
      const inRun = this.area.id === 'expedition' && !(this.area as ExpeditionArea).run.finished;
      if (inRun) {
        pendingLocaleReload = true;
        ui.hint(L('The new language applies when you return to the Refuge.'), 4000);
      }
      else location.reload();
    };
    // a language picked during an expedition takes effect on the way home
    if (areaId === 'refuge' && pendingLocaleReload) {
      pendingLocaleReload = false;
      this.s.store.flush();
      location.reload();
    }
    ui.onModal = (open) => {
      tele.menuOpen(open);
      if (!open) this.menuOpen = false;
      this.syncGameplayState();
    };
    if (!visibilityHooked) {
      // registered once: the scene restarts on every area change
      visibilityHooked = true;
      // Phaser reuses this scene instance across restarts, so "this" stays valid
      document.addEventListener('visibilitychange', () => {
        this.hidden = document.hidden;
        audio.setPaused(this.hidden);
        // CrazyGames handles focus loss itself (no gameplayStop here, per the SDK docs); only local input follows
        input.enabled = !this.paused;
        if (this.hidden) {
          input.releaseAll();
          this.s.store.flush();
          this.s.tele.exit(this.area.id);
        }
      });
    }

    audio.playTrack(this.area.music);
    const flags = window as unknown as { __abandoned?: boolean };
    if (data.awaken) storyUI.eyelids();
    if (areaId === 'grove' && !save.intro) this.introT = 0;
    else if (flags.__abandoned && areaId === 'refuge') {
      flags.__abandoned = false;
      ui.hint(L('The expedition was interrupted. You wake in the Refuge; everything you had earned before it is safe.'), 6000);
    } else if (data.from) ui.banner(L(this.area.name));
    else ui.hint(L('Welcome back.'), 2500);
    if (areaId === 'expedition') {
      const ex = this.area as ExpeditionArea;
      tele.expeditionStart(ex.plan.mode);
      tele.mark('firstExpedition');
      if (ex.plan.challenge) tele.mark('firstChallengeRun');
      this.queueBeat(async () => {
        ui.banner(L(MODES[ex.plan.mode].name));
        ui.hint(L(MODES[ex.plan.mode].objective) + ' ' + L('You have one second chance: the first fall sends you back to the room’s door.'), 7000);
        if (ex.plan.mode === 'surge' && ex.layout.surgeStart) ui.hint(L('Borrowed pair: {a} then {b}. Your own echoes wait at home.', { a: L(ECHOES[ex.layout.surgeStart[0] as EchoId].name), b: L(ECHOES[ex.layout.surgeStart[1] as EchoId].name) }), 6000);
      });
    }
    if (areaId === 'refuge' && data.ending) {
      world.player.respawn(25 * TILE + 8, 23 * TILE + 8, world);
      this.camX = world.player.x;
      this.camY = world.player.y - 20;
      this.queueBeat(() => this.mendingSequence());
    }
    if (areaId === 'refuge' && !save.story.refuge) {
      save.story.refuge = true;
      tele.mark('refugeEnter');
      this.persist(true);
    }
    if (areaId === 'crossing') tele.mark('crossingEnter');
    ui.fade(false);
    cg.loadingStop();
    tele.mark('firstFrame');
    this.syncGameplayState();
    this.events.once('shutdown', () => {
      // the save first; then the clean-up, which must never stop the next area from starting
      this.s.store.flush();
      for (const step of [() => this.director.destroy(), () => this.view.secrets.destroy(), () => audio.rain(false)]) {
        try {
          step();
        } catch (err) {
          console.warn('[echoborn] clean-up step failed', err);
        }
      }
    });
    this.storyOnEnter(areaId);
  }

  private get paused(): boolean {
    return this.s.ui.modal || this.menuOpen || this.hidden || this.leaving || this.cinematic;
  }

  private syncGameplayState(): void {
    if (this.s.ui.modal || this.menuOpen || this.cinematic) this.s.cg.gameplayStop();
    else this.s.cg.gameplayStart();
    this.s.input.enabled = !this.paused;
  }

  // ------------------------------------------------------------------ loop

  update(_time: number, delta: number): void {
    const { input, ui, tele, audio, save } = this.s;
    const world = this.area.world;
    const dt = Math.min(delta, 100) / 1000;
    tele.frame(dt, !this.paused);
    // safety net: a "menu open" flag with no visible window, or a frozen player with no
    // pending card, would block the game for good. Heal it and leave a trace.
    if (this.menuOpen && !ui.modal) {
      console.warn('[echoborn] menu flag without a window: resuming');
      this.menuOpen = false;
      this.syncGameplayState();
    }
    if (world.player.frozen && this.beatsPending === 0) world.player.frozen = false;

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
      save.stats.playTime += dt;
      this.tickIntro(dt);
      this.contextHints();
      this.storyTick();
    }

    this.view.sync(this.paused ? 1 : this.acc / STEP_MS, this.paused && !this.cinematic ? 0 : dt);
    this.followCamera(dt);

    const p = world.player;
    const objectiveRaw = world.objective?.text ?? null;
    const objective = world.objective ? L(world.objective.text, world.objective.params) : null;
    if (objective && objective !== this.lastObjective) {
      this.lastObjective = objective;
      tele.objective(objectiveRaw ?? objective);
    }
    const [a, b] = p.slots;
    const boss = world.enemies.find((e) => e.boss && e.active && !e.dead);
    ui.hud({
      hp: p.hp,
      maxHp: p.maxHp,
      res: p.resonance,
      resMax: p.resMax,
      cost: p.currentCost(),
      slots: p.slots,
      cd: p.echoCd > 0 ? p.echoCd / p.echoCdMax : 0,
      objective: this.introT >= 0 && this.introT < 2 ? null : objective,
      canInteract: p.interactTarget(world) !== null,
      discovered: !a || !b || save.fusions.includes(fusionId(a, b)),
      boss: boss ? { name: boss.boss!, hp: boss.hp, max: boss.maxHp, phase: (boss as { phase?: number }).phase ?? 1 } : null,
    });
    const fighting = world.enemies.some((e) => e.active && !e.dead && !e.passive);
    audio.setIntensity(boss ? 2 : fighting ? 1 : 0);

    this.saveTimer += dt;
    if (this.saveTimer > 15) {
      this.saveTimer = 0;
      this.persist();
    }
    if (this.s.debug) {
      ui.debug(`fps ${Math.round(this.game.loop.actualFps)}  tick ${world.tick}  ${this.area.id}\nplayer ${(p.x / TILE).toFixed(1)},${(p.y / TILE).toFixed(1)}  enemies ${world.enemies.length}  fx ${world.effects.length}`);
    }
  }

  private followCamera(dt: number): void {
    const cam = this.cameras.main;
    if (this.camTarget) {
      this.camX = this.camTarget.x;
      this.camY = this.camTarget.y;
      cam.centerOn(Math.round(this.camX), Math.round(this.camY));
      return;
    }
    const p = this.area.world.player;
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
    const world = this.area.world;
    if (!world.events.length) return;
    const evs = world.events.splice(0);
    for (const e of evs) this.onEvent(e);
  }

  private onEvent(e: GameEvent): void {
    const { save, tele, ui, cg, audio } = this.s;
    const p = this.area.world.player;
    switch (e.t) {
      case 'attack':
        tele.mark('firstAttack');
        break;
      case 'cast': {
        save.stats.casts++;
        if (e.infusion) {
          const fid = fusionId(e.carrier, e.infusion);
          save.fusionUse[fid] = (save.fusionUse[fid] ?? 0) + 1;
        }
        tele.mark('firstCast');
        if (e.infusion) {
          tele.fusion(fusionId(e.carrier, e.infusion));
          if (NEW_ECHOES.includes(e.carrier) || NEW_ECHOES.includes(e.infusion)) tele.mark('firstAdvancedFusion');
          if (!save.fusions.includes(fusionId(e.carrier, e.infusion))) this.queueBeat(() => this.discover(e.carrier, e.infusion!));
        }
        break;
      }
      case 'castFailed':
        ui.denied();
        if (e.reason === 'resonance') this.hintOnce('resonance', N('Not enough resonance. It refills over time, faster with every strike that lands.'));
        break;
      case 'echoGained':
        tele.mark('firstEcho');
        if (e.id === 'mirror') tele.mark('mirrorTaken');
        if (NEW_ECHOES.includes(e.id)) tele.mark('firstNewEcho');
        audio.play('echoGained');
        this.queueBeat(() => this.onEchoGained(e.id));
        break;
      case 'echoOverflow':
        ui.hint(`${ECHOES[e.id].name} echo absorbed: resonance and health restored.`, 2500);
        break;
      case 'upgradeGained':
        if (!save.upgrades.includes(e.id)) save.upgrades.push(e.id);
        this.persist(true);
        this.queueBeat(() => ui.upgradeCard(e.id));
        break;
      case 'enemyKilled':
        save.stats.kills++;
        if (e.elite && (e.fusions ?? 0) >= 2 && completeChallenge(save, 'twofold')) ui.hint(L('Mastery: {name}', { name: L('Twofold') }), 3000);
        if (e.kind === 'emberling') tele.mark('emberlingKilled');
        break;
      case 'playerHurt':
        break;
      case 'playerDied':
        this.onDeath();
        break;
      case 'checkpoint': {
        const first = !save.lanterns.includes(`${e.id}`);
        save.checkpoint = { area: this.area.id as SavedArea, x: e.x, y: e.y };
        if (first) save.lanterns.push(e.id);
        this.persist(true);
        if (first) this.hintOnce('lantern', N('Lantern lit. If you fall, you will wake here with full health.'));
        break;
      }
      case 'puzzleSolved':
        if (!save.puzzles.includes(e.id)) save.puzzles.push(e.id);
        this.persist(true);
        if (e.id === 'shrineGate') ui.hint(N('The barrier dissolves.'), 2500);
        if (e.id === 'c:drift') tele.mark('anchorPuzzle');
        if (e.id === 'c:span') tele.mark('recallPuzzle');
        if (e.id === 'c:roots') ui.hint(N('The roots grip both sockets. The garden door opens.'), 3500);
        if (e.id === 'c:shortcut') ui.hint(N('A shortcut to the Sentinel Court is open.'), 3500);
        break;
      case 'hint':
        ui.hint(e.text, 5000);
        break;
      case 'encounterStart':
        this.storyOnEncounter(e.id);
        if (e.id === 'ember') this.hintOnce('combat', N('{attack} to strike. {dodge} to dodge through attacks: red markers show where they land.'), 7000);
        if (e.id === 'meadow' && p.slots[0]) this.hintOnce('meadow', N('Skitterlings flash red before they lunge. Dodge, then strike back.'), 6000);
        if (e.id === 'hollow') this.hintOnce('hollow', N('Thudhorns charge in straight lines. Sidestep and let it slam into the rocks: a stunned Thudhorn takes extra damage.'), 8000);
        if (e.id === 'c:moths') this.hintOnce('moths', N('Phasemoths mark where they will reappear. Watch the ring, not the moth: hit it while it rests after its dive.'), 8000);
        if (e.id === 'c:court') this.hintOnce('court', N('Sentinels fire along the red line, then rest. Break line of sight behind walls, or stand where their shards cannot reach.'), 8000);
        if (e.id === 'c:warden') this.hintOnce('warden', N('The Warden learns. Hit it with the same family of echoes and it hardens against it.'), 7000);
        break;
      case 'encounterClear':
        if (!save.encounters.includes(e.id)) save.encounters.push(e.id);
        if (e.id === 'meadow') tele.mark('meadowClear');
        if (e.id === 'meadow' || e.id === 'hollow') this.placeLyra();
        if (e.id === 'hollow') {
          tele.mark('hollowClear');
          cg.happytime();
        }
        this.persist(true);
        break;
      case 'bossPhase':
        if (e.id === 'knight') this.director.bark({ who: 'knight', text: N('…no. That isn’t how it ended.') }, 3);
        if (e.id === 'archivist2') this.s.audio.setBossPhase(2);
        if (e.id === 'archivist3') this.s.audio.setBossPhase(3);
        if (e.id === 'archivist2') this.director.bark({ who: 'archivist', text: N('You cannot restore what never was.') }, 3);
        if (e.id === 'archivist3') this.director.bark({ who: 'archivist', text: N('Do you even remember who you were?') }, 3.2);
        if (e.id === 'archivist2') {
          tele.mark('archivistPhase2');
          ui.hint(L('The library tilts. Time thickens in places: step around the slow fields.'), 5000);
        } else if (e.id === 'archivist3') tele.mark('archivistPhase3');
        else tele.mark(e.id === 'knight' ? 'knightPhase2' : 'rootboundPhase2');
        break;
      case 'bossDefeated':
        if (!save.bosses.includes(e.id)) save.bosses.push(e.id);
        // Phase 7: the area's anomalies quiet down now; the line about it waits for the boss's own beats (queued below)
        const calmActs = this.secrets ? this.secrets.onBoss(e.id) : [];
        this.runSecretActions(calmActs.filter((a) => a.a !== 'hint'));
        if (BOSS_SHARDS[e.id] && e.id !== 'archivist') {
          const paid = claim(save, `boss:${e.id}`, BOSS_SHARDS[e.id]);
          if (paid) ui.hint(L('+{n} Memory Shards', { n: paid }), 3000);
        }
        tele.boss(e.id);
        if (e.id === 'knight') tele.mark('knightDefeated');
        else if (e.id === 'rootbound') tele.mark('rootboundDefeated');
        cg.happytime();
        this.view.victoryPose();
        if (e.id === 'archivist') {
          audio.setBossPhase(0);
          tele.mark('archivistDefeated');
          this.queueBeat(() => this.archivistDefeated());
        }
        if (e.id === 'rootbound') this.queueBeat(() => this.autoMemory());
        if (e.id === 'knight') {
          save.crossingDone = true;
          tele.mark('crossingComplete');
          this.queueBeat(async () => {
            await this.autoMemory();
            if (!hasSeen(save, 'scene:watcher.bridge')) await this.director.play(SCENES['scene:watcher.bridge']);
            const found = allFusions().filter((f) => save.fusions.includes(fusionId(f.carrier, f.infusion))).length;
            await ui.complete({ title: N('The Crossing holds its breath'), area: N('Shattered Crossing'), time: save.stats.playTime, kills: save.stats.kills, deaths: save.stats.deaths, fusions: found, totalFusions: allFusions().length });
          });
        }
        {
          const later = calmActs.filter((a) => a.a === 'hint');
          if (later.length) this.queueBeat(async () => this.runSecretActions(later));
        }
        this.persist(true);
        break;
      case 'areaExit':
        this.leaveTo(e.to as AreaId);
        break;
      case 'station':
        if (e.id.startsWith('altar:')) this.useAltar(Number(e.id.slice(6)));
        else this.useStation(e.id);
        break;
      case 'runExit':
        this.finishRun(true);
        break;
      case 'fragment':
        audio.play('upgrade');
        ui.hint(L('Memory fragment recovered.'), 1800);
        break;
      case 'secretFound': {
        const paid = completeChallenge(save, 'secret');
        ui.hint(L('A hidden alcove.') + (paid ? ' ' + L('Mastery: {name} (+{n} shards)', { name: L('Keen Eye'), n: paid }) : ''), 3500);
        this.persist(true);
        break;
      }
      case 'archivistRec':
        this.hintOnce('rec', L('It is recording you. What you do now, it will do back. Its sigil glows gold: whatever lands there will hit it instead.'), 8000);
        break;
      case 'archivistBacklash':
        tele.mark('archivistBacklash');
        if (completeChallenge(save, 'backlash')) ui.hint(L('Mastery: {name}', { name: L('Turned Pages') }), 3000);
        else this.hintOnce('backlash', L('Echo Backlash! Its own replay staggers it.'), 3000);
        break;
      case 'residueLeft':
        tele.mark('firstResidue');
        if (e.kind === 'rift') this.hintOnce('residue-rift', L('Blink left a rift behind. Step into it to warp to where you landed. Enemies can use it too.'), 6500);
        if (e.kind === 'cinder') this.hintOnce('residue-cinder', L('Ember left a cinder: it burns whoever stands in it. A Pulse turns any residue into a burst; Anchor fixes it in place.'), 7000);
        if (e.kind === 'node') this.hintOnce('residue-node', L('Your double left a resonance node. Cast while standing in it for a stronger echo.'), 6500);
        break;
      case 'talk':
        if (e.id === 'lyra' || e.id === 'orren') this.talkTo(e.id);
        else say(ui, L(villagerLineV6(e.id, { runs: save.runs.completed, keys: save.keys.length, archivist: save.story.archivist, choice: choiceOf(save, 'memory') })));
        break;
      case 'memory': {
        const m = memoryById(e.id);
        if (m) this.playMemory(m.id);
        break;
      }
      case 'secret':
        this.onSecret(e.kind, e.id, e.tag, e.src);
        break;
      case 'micro':
        this.onMicro(e.id);
        break;
    }
  }

  // ------------------------------------------------------------------ Phase 7: secrets

  private stageCtx(): StageCtx {
    return { scene: this, view: this.view, audio: this.s.audio, world: this.area.world, story: storyUI!, save: this.s.save, engine: this.secrets, music: this.area.music };
  }

  private fighting(): boolean {
    return this.area.world.enemies.some((e) => e.active && !e.dead && !e.passive);
  }

  private onSecret(kind: 'curio' | 'relic' | 'zone' | 'echo', id: string, tag?: string, src?: string): void {
    if (!this.secrets) return;
    const { save } = this.s;
    // the rain over the quiet pool: once, after the hollow, never during a fight
    if (id === 'zone.rain') {
      if (!hasSeen(save, 'scene:rain') && save.encounters.includes('hollow') && !this.fighting() && !this.director.busy && !this.view.secrets.raining) this.queueSecret('scene', 'scene:rain');
      return;
    }
    this.runSecretActions(this.secrets.handle({ kind, id, tag, src }));
  }

  private runSecretActions(acts: SecretAction[]): void {
    const { ui, audio, save, tele } = this.s;
    let dirty = false;
    for (const a of acts) {
      switch (a.a) {
        case 'hint':
          ui.hint(L(a.text, a.params), a.ms ?? 4500);
          break;
        case 'read':
          void this.director.read(L(a.name), a.lines.map((t) => L(t, a.params)));
          break;
        case 'memory':
        case 'scene':
          this.queueSecret(a.a, a.id);
          break;
        case 'relic':
          dirty = true;
          this.toast(() => relicToast(ui, save, a.id));
          audio.play('upgrade');
          tele.mark('firstRelic');
          break;
        case 'found': {
          dirty = true;
          const def = secretById(a.id);
          this.toast(() => foundToast(ui, save, a.id));
          tele.mark('firstSecret');
          if (def?.cat === 'egg') tele.mark('firstEgg');
          if (a.id === 'myst:ninth') tele.mark('ninthEcho');
          break;
        }
        case 'chain':
          dirty = true;
          this.toast(() => chainToast(ui, a.id));
          break;
        case 'clue':
          ui.hint(L('A clue to the Ninth Echo ({n}/3).', { n: a.n }), 4500);
          break;
        case 'shards':
          dirty = true;
          ui.hint(L('+{n} Memory Shards', { n: a.n }), 3000);
          break;
        case 'cosmetic':
          dirty = true;
          ui.hint(L('New scarf: {name}. Wear it at the Heart Crystal.', { name: L(unlockDef(a.id)?.name ?? a.id) }), 5000);
          break;
        case 'refresh':
          this.view.secrets.setDecor(decorFor(this.area.id, save));
          break;
        case 'sfx':
          audio.play(a.id, a.x, a.y);
          break;
        case 'note':
          audio.note(a.midi, a.x, a.y);
          this.view.secrets.note(a.x, a.y, a.n, a.tint ?? [0x9fe8ff, 0xc7a4ff, 0xffb3d9, 0xe8cf7e][Math.max(0, a.n - 1)] ?? 0xc7a4ff);
          break;
        case 'trace':
          this.view.secrets.trace();
          break;
        case 'calm':
          this.view.setCalm(true);
          break;
      }
    }
    if (dirty || acts.length) this.persist(true);
  }

  /** Shows notices one after another, about four seconds each. */
  private toast(show: () => void): void {
    this.toasts.push(show);
    if (!this.toastBusy) this.nextToast();
  }

  private nextToast(): void {
    const show = this.toasts.shift();
    if (!show) {
      this.toastBusy = false;
      return;
    }
    this.toastBusy = true;
    show();
    this.time.delayedCall(4400, () => this.nextToast());
  }

  /** A memory or scene started by a secret: right away, or as soon as the fight is over. */
  private queueSecret(kind: 'memory' | 'scene', id: string): void {
    if (this.secretPlaying === id) return;
    if (this.fighting() || this.director.busy) {
      if (!this.pendingScenes.some((p) => p.id === id)) this.pendingScenes.push({ kind, id });
      return;
    }
    void this.playSecret(kind, id);
  }

  private async playSecret(kind: 'memory' | 'scene', id: string): Promise<void> {
    if (this.secretPlaying === id) return;
    this.secretPlaying = id;
    try {
      if (kind === 'memory') {
        const m = memoryById(id);
        if (!m) return;
        const fresh = !this.s.save.story.memories.includes(id);
        await this.director.playMemory(m);
        this.memoryDone(id, fresh);
        return;
      }
      const sc = SCENES[id];
      if (!sc) return;
      await this.director.play(sc);
      if (this.secrets) this.runSecretActions(this.secrets.onScene(id));
    } finally {
      this.secretPlaying = null;
      // scenes may silence the music or switch to the theme: the place's own music comes back
      // (after the rain, the rain's fade brings it back itself)
      if (!this.leaving && !this.view.secrets.raining) this.s.audio.playTrack(this.area.music);
    }
  }

  /** Small world events with a voice: Pip and Oda notice things. */
  private onMicro(id: string): void {
    const { ui, save } = this.s;
    if (id === 'pip') say(ui, L(save.world.relics.includes('relic:figurine') ? N('Pip: You found a knight on the pond? It isn’t mine. …Can I hold it?') : save.world.secrets.length > 4 ? N('Pip: Wren says you find things nobody else finds. Find me a frog.') : N('Pip: Did you see the cat? It always goes that way. I don’t know where that way goes.')));
    if (id === 'lamplight') say(ui, L(N('Oda: There. Now it remembers it’s a lantern.')));
  }

  /** The Archive's Replays: the scene again, over the paused game. */
  private replay(id: string): void {
    const { ui, save, tele } = this.s;
    if (this.cinematic || this.area.id === 'expedition') return;
    ui.closeModal();
    this.menuOpen = false;
    this.setCinematic(true);
    tele.mark('firstReplay');
    if (!this.scene.manager.keys['replay']) this.scene.add('replay', ReplayScene, false);
    this.scene.launch('replay', {
      id,
      save,
      music: this.area.music,
      onDone: () => {
        this.setCinematic(false);
        this.s.audio.playTrack(this.area.music);
      },
    });
    this.scene.bringToTop('replay');
  }

  // ------------------------------------------------------------------ refuge

  private useStation(id: string): void {
    const { ui, save, audio, tele } = this.s;
    if (ui.modal) return;
    audio.play('ui');
    switch (id) {
      case 'forge':
        tele.mark('forgeOpened');
        this.toggleCodex(L('The Forge'));
        return;
      case 'heart':
        this.menuOpen = true;
        heartShop(
          ui,
          save,
          (uid) => {
            if (buyUnlock(save, uid) === 'ok') {
              if (uid === 'training') addTraining(this.area.world);
              audio.play('unlock');
              tele.mark('firstUnlock');
              this.applyMeta();
              this.persist(true);
            }
          },
          (c) => {
            save.cosmetic = c;
            this.applyMeta();
            this.persist();
          },
        );
        return;
      case 'archive':
        this.menuOpen = true;
        archive(ui, save, (id) => this.replay(id));
        return;
      case 'table': {
        this.menuOpen = true;
        const plans = Object.fromEntries(ALL_MODES.map((m) => [m, makePlan(m, tableSeed(m, save.runs.started))])) as Record<ModeId, ExpeditionPlan>;
        const today = dateKey(new Date());
        const d = dailyPlan(today);
        expeditionTable(ui, {
          save,
          plans,
          daily: { ...makePlan(d.mode, d.seed, { daily: true }), day: today },
          dailyDone: save.daily === today,
          challengeUnlocked: save.story.archivist,
          launch: (plan) => this.startExpedition(plan),
        });
        return;
      }
      case 'gate':
        if (!stacksOpen(save)) {
          ui.hint(L('Three sockets, {n} lit. Each kind of expedition hides a Memory Key the first time you clear it.', { n: save.keys.length }), 6000);
          return;
        }
        this.menuOpen = true;
        void confirm(ui, L('The Archivist’s Stacks'), save.story.archivist ? L('The library is quiet now, but the Archivist still keeps its pages. Face it again?') : L('Beyond the gate, something has been watching every move you made. It is waiting to show you.'), L('Enter'), L('Not yet')).then((yes) => {
          if (yes) this.leaveTo('stacks');
        });
        return;
      case 'spar':
        this.spar();
        return;
    }
  }

  /** The sparring circle: three Skitterlings, once the previous three are gone. */
  private spar(): void {
    const w = this.area.world;
    if (w.enemies.some((e) => !e.passive && !e.dead)) {
      this.s.ui.hint(L('Finish the current bout first.'), 2500);
      return;
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const en = ENEMY_FACTORY.s(13 * 16 + 8 + Math.cos(a) * 28, 28 * 16 + 8 + Math.sin(a) * 20);
      w.addEnemy(en);
      w.fx.push({ t: 'spawn', x: en.x, y: en.y });
    }
    w.sfx('spawn');
  }

  /** Permanent unlocks that change the player right away (Resonator coils, scarf). */
  private applyMeta(): void {
    const p = this.area.world.player;
    p.setMeta(this.s.save.unlocks);
    this.view.setScarf(this.s.save.cosmetic);
  }

  private startExpedition(plan: ExpeditionPlan): void {
    const { save } = this.s;
    save.runs.started++;
    const runId = save.runs.started;
    save.runs.active = { id: runId, mode: plan.mode, seed: plan.seed, challenge: plan.challenge, daily: plan.daily, premod: plan.premod };
    this.persist(true);
    this.leaveTo('expedition', { plan, runId });
  }

  /** A reward altar (two run modifiers) or an Echo Surge altar (swap one echo). */
  private useAltar(propId: number): void {
    const { ui, save, audio, tele } = this.s;
    const ex = this.area as ExpeditionArea;
    const altar = ex.world.props.find((p) => p.id === propId) as Altar | undefined;
    if (!altar || altar.used || ui.modal) return;
    const p = ex.world.player;
    this.menuOpen = true;
    this.mustAnswer = true;
    if (altar.variant === 'mods') {
      const offers = ex.offers.filter((m) => !p.mods.has(m));
      void rewardChoice(ui, offers.length ? offers : ex.offers, [...p.mods]).then((id) => {
        this.mustAnswer = false;
        altar.consume();
        // at the cap, the new modifier replaces the oldest one (and says so)
        if (p.mods.size >= MAX_RUN_MODS) {
          const oldest = [...p.mods][0];
          p.removeMod(oldest);
          ui.hint(L('Three modifiers at most: {new} replaces {old}.', { new: L(RUN_MODS[id].name), old: L(RUN_MODS[oldest as keyof typeof RUN_MODS]?.name ?? oldest) }), 4500);
        }
        p.addMod(id);
        if (!save.modsFound.includes(id)) save.modsFound.push(id);
        p.heal(p.maxHp);
        audio.play('unlock');
        tele.mark('firstRunMod');
        this.persist(true);
      });
    } else if (altar.variant === 'surge' && ex.surgeOffer) {
      void surgeChoice(ui, ex.surgeOffer, p.slots).then((c) => {
        this.mustAnswer = false;
        altar.consume();
        if (!c) return;
        p.owned.delete(p.slots[c.slot]!);
        p.owned.add(c.id);
        p.slots[c.slot] = c.id;
        audio.play('echoGained');
      });
    }
  }

  /** End of an expedition: rewards (once), challenges, results, then home. */
  private finishRun(cleared: boolean): void {
    const ex = this.area as ExpeditionArea;
    if (ex.run.finished) return;
    ex.run.finished = true;
    const { save, ui, tele, audio, cg } = this.s;
    const time = ex.world.time - ex.run.startT;
    const p = ex.world.player;
    const today = ex.plan.day ?? dateKey(new Date());
    const surgeFusions = [...ex.run.fusions].filter((f) => f.includes('>')).length;
    const summary: RunSummary = { mode: ex.plan.mode, challenge: ex.plan.challenge, daily: ex.plan.daily, elites: ex.run.elites, fragments: ex.run.fragments, risky: ex.run.risky, distinctFusions: surgeFusions, hits: ex.run.hits };
    const done: string[] = [];
    let res = { paid: 0, lines: [] as { label: string; shards: number }[], newKey: false };
    if (cleared) {
      res = completeRun(save, ex.run.id, summary, time, ex.plan.seed, today);
      const tryC = (id: string, cond: boolean) => {
        if (cond && completeChallenge(save, id)) done.push(L(CHALLENGES.find((c) => c.id === id)!.name));
      };
      tryC('untouched', ex.run.hits === 0);
      tryC('fractured', ex.plan.challenge);
      tryC('daily', ex.plan.daily);
      tryC('surgeon', ex.plan.mode === 'surge' && surgeFusions >= 4);
      tele.expeditionEnd(true, time);
      tele.mark('firstExpeditionClear');
      audio.play('victory');
      cg.happytime();
    } else {
      failRun(save, ex.run.id, ex.plan.mode, time, ex.plan.seed, ex.plan.challenge, ex.plan.daily);
      tele.expeditionEnd(false, time);
    }
    save.runs.active = null;
    this.persist(true);
    this.menuOpen = true;
    this.mustAnswer = true;
    void results(ui, {
      cleared,
      modeName: L(MODES[ex.plan.mode].name),
      time,
      lines: res.lines,
      paid: res.paid,
      shards: save.shards,
      mods: [...p.mods],
      fusions: ex.run.fusions.size,
      challenges: done,
      newKey: res.newKey,
      next: this.nextGoals(),
    }).then((choice) => {
      this.mustAnswer = false;
      // "Set out again": a fresh chart of the same kind (a Daily is played once: the next one is a Hunt)
      if (choice === 'again') {
        const mode = ex.plan.daily ? 'hunt' : ex.plan.mode;
        const next = makePlan(mode, tableSeed(mode, save.runs.started), { challenge: ex.plan.challenge, premod: ex.plan.premod });
        this.s.tele.mark('quickRestart');
        this.startExpedition(next);
      } else this.leaveTo('refuge');
    });
  }

  /** The Archivist falls: the reward (once), Vael and the Last Page, then home. */
  private async archivistDefeated(): Promise<void> {
    const { save, ui } = this.s;
    const first = !save.story.archivist;
    const mendFrom = Math.min(0.5, save.keys.length / 6);
    if (first) {
      save.story.archivist = true;
      claim(save, 'boss:archivist', BOSS_SHARDS.archivist);
      this.persist(true);
    }
    if (!choiceOf(save, 'memory')) {
      // the choice is the player's: skipping the scene stops at it
      await this.director.play(SCENES['scene:lastpage']);
      this.leaveTo('refuge', save.story.ending ? {} : { ending: true, mendFrom });
      return;
    }
    this.mustAnswer = true;
    await storyPages(ui, [{ kicker: L('The Archivist'), title: L('Read again'), text: L('The pages settle. It will be waiting, as it always is.') }], L('Return to the Refuge'));
    this.mustAnswer = false;
    this.leaveTo('refuge');
  }

  /** In the Refuge: the Heart mends (with a violet vein if the page was read), then the chapter ends. */
  private async mendingSequence(): Promise<void> {
    const { ui, save, audio, tele } = this.s;
    // a tab closed during the Last Page: the choice is still the player's to make
    if (!choiceOf(save, 'memory')) await this.director.play(SCENES['scene:lastpage']);
    const keep = choiceOf(save, 'memory') === 'keep';
    const w = this.area.world;
    if (!w.props.some((p) => p instanceof Keepsake)) w.addProp(keep ? new Keepsake(27 * 16 + 8, 24 * 16 + 8, 'lantern') : new Keepsake(22 * 16 + 8, 26 * 16 + 8, 'lectern'));
    const heart = { x: 25 * 16 + 8, y: 20 * 16 + 8 };
    this.camX = heart.x;
    this.camY = heart.y;
    this.view.heartVein = keep;
    const from = this.view.heartMend;
    audio.playTrack('memory');
    audio.play('unlock');
    this.setCinematic(true);
    storyUI?.bars(true);
    await new Promise<void>((done) => {
      let t = 0;
      const ev = this.time.addEvent({
        delay: 50,
        loop: true,
        callback: () => {
          t += 0.05;
          this.view.heartMend = from + (1 - from) * Math.min(1, t / 3);
          if (Math.floor(t * 20) % 4 === 0) {
            const a = Math.random() * Math.PI * 2;
            w.fx.push({ t: 'blink', x0: heart.x + Math.cos(a) * 160, y0: heart.y + Math.sin(a) * 100, x1: heart.x, y1: heart.y - 30 });
          }
          if (t >= 3.4) {
            ev.remove();
            w.fx.push({ t: 'upgrade', x: heart.x, y: heart.y - 30 });
            w.shake(4, 0.4);
            done();
          }
        },
      });
    });
    this.setCinematic(false);
    save.story.ending = true;
    markSeen(save, 'scene:mend');
    tele.mark('endingSeen');
    this.persist(true);
    await this.director.play(SCENES['scene:end']);
    await storyPages(
      ui,
      [
        { kicker: L('The Hollow Refuge'), title: L('The Heart mends'), text: L(keep ? N('The Heart closes around a thin violet vein, a future it now remembers. In the square, a new lantern burns.') : N('The Heart closes clear and quiet. The Last Page rests under the Archive’s seal, in the square where everyone can see it.')) },
        { kicker: L('New'), title: L('Fractured Expeditions'), text: L('The Expedition Table now offers Fractured Expeditions: tougher foes, elites everywhere, better rewards. The Archivist’s scarf waits at the Heart. +{n} Memory Shards.', { n: BOSS_SHARDS.archivist }) },
      ],
      L('Continue'),
    );
    audio.playTrack(this.area.music);
  }

  // ------------------------------------------------------------------ story

  /** The prologue again, from the pause menu, over the paused game. */
  private async replayPrologue(): Promise<void> {
    this.setCinematic(true);
    let PrologueScene: typeof import('./PrologueScene.ts').PrologueScene;
    try {
      ({ PrologueScene } = await import('./PrologueScene.ts'));
    } catch (err) {
      console.error('[echoborn] prologue unavailable', err);
      this.setCinematic(false);
      this.s.ui.hint(L('The prologue could not be loaded. Check your connection and try again.'), 4000);
      return;
    }
    if (!this.scene.manager.keys['prologue']) this.scene.add('prologue', PrologueScene, false);
    this.scene.launch('prologue', {
      replay: true,
      onDone: () => {
        this.setCinematic(false);
        this.s.audio.playTrack(this.area.music);
      },
    });
    this.scene.bringToTop('prologue');
  }

  private setCinematic(on: boolean): void {
    if (this.cinematic === on) return;
    this.cinematic = on;
    this.view.promptsHidden = on;
    if (on) this.s.input.releaseAll();
    this.syncGameplayState();
  }

  /** Scenes that play when you arrive somewhere for the first time. */
  private storyOnEnter(areaId: AreaId): void {
    const { save } = this.s;
    if (areaId === 'stacks' && !save.story.archivist && !hasSeen(save, 'scene:archive.warning')) this.time.delayedCall(700, () => this.queueSecret('scene', 'scene:archive.warning'));
    if (areaId === 'refuge' && save.story.ending && save.story.memories.length >= 10 && !hasSeen(save, 'scene:remembered')) this.time.delayedCall(1400, () => this.queueSecret('scene', 'scene:remembered'));
    if (areaId === 'crossing' && !hasSeen(save, 'scene:ruins') && !save.bosses.includes('knight')) this.time.delayedCall(900, () => void this.director.play(SCENES['scene:ruins']).then(() => this.placeLyra()));
  }

  /** Walk-in triggers, checked every frame of play. */
  private storyTick(): void {
    if (this.director.busy || this.s.ui.modal || this.beatsPending > 0) return;
    const { save } = this.s;
    const p = this.area.world.player;
    // Phase 7: secret scenes held back by a fight, and the Ninefold Seal
    if (!this.fighting()) {
      const next = this.pendingScenes.shift();
      if (next) return void this.playSecret(next.kind, next.id);
      if (this.secrets?.sealReady()) return void this.playSecret('scene', 'scene:seal');
    }
    // the sealed door hums the Echo motif, clearer as you come closer; violet motes show it too
    if (this.area.id === 'refuge' && !save.world.flags.includes('open:refuge.seal')) {
      const sx = 48 * TILE + 8;
      const sy = 5.5 * TILE + 8;
      const d = Math.hypot(p.x - sx, p.y - sy);
      this.humT -= 1 / 60;
      if (d < 320 && this.humT <= 0) {
        this.humT = 0.62;
        const k = 1 - d / 320;
        const motif = [69, 74, 76, 77, 76, 74, 0, 0];
        const n = motif[this.humStep++ % motif.length];
        if (n) {
          this.s.audio.far(n, 0.07 * k * k, Math.max(-0.7, Math.min(0.7, (sx - p.x) / 220)));
          if (k > 0.25) this.area.world.fx.push({ t: 'cast', x: sx, y: sy - 6, color: '#a98cff' });
        }
      }
    }
    // the Chorus Crystal sings, now and then, the voice of the echo you carry (its glow shows it too);
    // carrying the Mirror it sings with itself, the same note twice
    if (this.area.id === 'crossing' && !this.fighting()) {
      const cx = CHORUS_AT[0] * TILE + 8;
      const cy = CHORUS_AT[1] * TILE + 8;
      const d = Math.hypot(p.x - cx, p.y - cy);
      this.chorusT -= 1 / 60;
      const id = p.slots[0] ?? p.slots[1];
      if (d < 120 && this.chorusT <= 0 && id) {
        this.chorusT = 2.2;
        const k = 1 - d / 120;
        const pan = Math.max(-0.7, Math.min(0.7, (cx - p.x) / 220));
        const mirror = p.slots.includes('mirror');
        this.s.audio.far(CHORUS_VOICE[mirror ? 'mirror' : id], 0.08 * k, pan);
        if (mirror) this.time.delayedCall(260, () => this.s.audio.far(CHORUS_VOICE.mirror + 7, 0.07 * k, pan));
        this.view.secrets.note(cx, cy, 0, parseInt(ECHOES[mirror ? 'mirror' : id].color.slice(1), 16));
      }
    }
    if (this.area.id === 'grove' && Math.abs(p.x - 67.5 * TILE) < 140 && Math.abs(p.y - 42 * TILE) < 90) {
      this.snoreT -= 1 / 60;
      if (this.snoreT <= 0) {
        this.snoreT = 3.2;
        this.s.audio.play('snore', 67.5 * TILE, 43 * TILE);
      }
    }
    const tx = p.x / TILE;
    const ty = p.y / TILE;
    if (this.area.id !== 'grove') return;
    // never in the middle of a fight
    if (this.area.world.enemies.some((e) => e.active && !e.dead && !e.passive)) return;
    if (!hasSeen(save, 'scene:lyra') && p.owned.has('ember') && tx > 9.5 && tx < 15) void this.director.play(SCENES['scene:lyra']).then(() => this.placeLyra());
    else if (!hasSeen(save, 'scene:watcher.gap') && p.owned.has('blink') && save.encounters.includes('meadow') && tx > 27 && tx < 31.5 && ty > 16 && ty < 24) void this.director.play(SCENES['scene:watcher.gap']);
  }

  /** Puts Lyra where the story wants her now (after a scene or a cleared fight). */
  private placeLyra(): void {
    const w = this.area.world;
    const spot = lyraSpot(this.area.id, this.s.save);
    const cur = w.props.find((q): q is StoryNpc => q instanceof StoryNpc && q.who === 'lyra');
    if (cur && spot && Math.abs(cur.x - (spot[0] * TILE + 8)) < 2 && Math.abs(cur.y - (spot[1] * TILE + 8)) < 2) return;
    if (cur) cur.removed = true;
    if (spot) w.addProp(new StoryNpc(spot[0] * TILE + 8, spot[1] * TILE + 8, 'lyra'));
  }

  /** Story beats tied to a fight starting. */
  private storyOnEncounter(id: string): void {
    const { save } = this.s;
    const w = this.area.world;
    if (id === 'ember' && markSeen(save, 'beat:recognized')) {
      // the first emberling stops and looks at you before it attacks
      const em = w.enemies.find((e) => e.kind === 'emberling');
      if (em) em.rootT = 1.4;
    }
    if (id === 'rootbound' && !hasSeen(save, 'scene:rootbound')) void this.director.play(SCENES['scene:rootbound']);
    if (id === 'c:knight' && !hasSeen(save, 'scene:knight')) void this.director.play(SCENES['scene:knight']);
    if (id === 'archivist') {
      this.s.audio.setBossPhase(1);
      const line = { who: 'archivist' as const, text: N('Every action leaves a consequence.') };
      if (!hasSeen(save, 'scene:archive')) void this.director.play(SCENES['scene:archive']).then(() => this.director.bark(line, 3));
      else this.director.bark(line, 3);
    }
  }

  /** Talking to Lyra or Orren: the important conversation if one is due, else a short line. */
  private talkTo(who: 'lyra' | 'orren'): void {
    if (this.director.busy) return;
    const { save } = this.s;
    const st = save.story;
    const choice = choiceOf(save, 'memory');
    const area = this.area.id;
    if (who === 'orren') {
      if (!st.met.includes('orren')) return void this.director.play(SCENES['scene:orren']);
      if (save.keys.length >= 3 && !st.archivist && !hasSeen(save, 'scene:orren.keys')) return void this.director.play(SCENES['scene:orren.keys']);
      if (choice && TALKS[`talk:orren.after.${choice}`] && !hasSeen(save, `talk:orren.after.${choice}`)) return void this.director.talk(`talk:orren.after.${choice}`);
    } else {
      // an older save met her before she existed: she simply knows you now
      meet(save, 'lyra');
      if (area === 'grove' && save.encounters.includes('hollow') && !hasSeen(save, 'talk:lyra.hollow')) return void this.director.talk('talk:lyra.hollow').then(() => this.placeLyra());
      if (area === 'refuge' && st.met.includes('orren') && !hasSeen(save, 'scene:lyra.refuge')) return void this.director.play(SCENES['scene:lyra.refuge']);
      if (choice && TALKS[`talk:lyra.after.${choice}`] && !hasSeen(save, `talk:lyra.after.${choice}`)) return void this.director.talk(`talk:lyra.after.${choice}`);
    }
    // Phase 7: a word about what you found, once per discovery (the letter stays by Lyra's crystal)
    const sec = secretTalk(who, save, area);
    if (sec)
      return void this.director.talk(sec).then(() => {
        if (sec === 'talk:lyra.sec.letter' && this.area.id === 'refuge') this.view.secrets.setDecor(decorFor('refuge', save));
        this.persist(true);
      });
    void this.director.line(idleLine(who, { area, keys: save.keys.length, choice, archivist: st.archivist }));
  }

  private memoryDone(id: string, fresh: boolean): void {
    for (const p of this.area.world.props) if (p instanceof MemoryEcho && p.memory === id) p.recovered = true;
    if (this.secrets) this.runSecretActions(this.secrets.onMemory(id));
    if (!fresh) return;
    const m = memoryById(id)!;
    this.s.audio.play('upgrade');
    this.s.ui.hint(L('Echo Memory recovered: {title}. The Journal keeps it.', { title: L(m.title) }), 4000);
  }

  private playMemory(id: string): void {
    const m = memoryById(id);
    if (!m || this.director.busy) return;
    const fresh = !this.s.save.story.memories.includes(id);
    void this.director.playMemory(m).then(() => this.memoryDone(id, fresh));
  }

  /** A boss memory plays by itself the first time (its crystal stays for later). */
  private async autoMemory(): Promise<void> {
    const m = pendingAutoMemory(this.area.id, this.s.save);
    if (!m) return;
    const w = this.area.world;
    if (!w.props.some((p) => p instanceof MemoryEcho && p.memory === m.id)) w.addProp(new MemoryEcho(m.at[0] * TILE + 8, m.at[1] * TILE + 8, m.id, false));
    await this.director.playMemory(m);
    this.memoryDone(m.id, true);
  }

  /** One to three concrete reasons to keep playing, shown on the results screen. */
  private nextGoals(): string[] {
    const { save } = this.s;
    const out: string[] = [];
    if (save.keys.length < 3) out.push(L('Memory Keys: {n}/3. Try a kind of expedition you have not cleared yet.', { n: save.keys.length }));
    else if (!save.story.archivist) out.push(L('All three keys: the Archivist’s gate is open.'));
    const affordable = UNLOCKS.find((u) => canBuy(save, u.id) === 'ok');
    const near = UNLOCKS.filter((u) => canBuy(save, u.id) === 'shards').sort((a, b) => a.cost - b.cost)[0];
    if (affordable) out.push(L('You can afford {name} at the Heart Crystal.', { name: L(affordable.name) }));
    else if (near) out.push(L('{n} more shards for {name}.', { n: near.cost - save.shards, name: L(near.name) }));
    const untried = 56 - save.fusions.length;
    if (out.length < 3 && untried > 0) out.push(L('{n} fusions still untried.', { n: untried }));
    return out.slice(0, 3);
  }

  /** Short, non-narrative transition: fade, save, rebuild the scene in the next area. */
  private leaveTo(to: AreaId, extra: { plan?: ExpeditionPlan; runId?: number; ending?: boolean; mendFrom?: number } = {}): void {
    if (this.leaving) return;
    const { save, ui, tele, cg } = this.s;
    this.leaving = true;
    if (this.area.id === 'grove' && to === 'crossing' && !save.completed) {
      save.completed = true;
      tele.mark('groveComplete');
      cg.happytime();
    }
    save.area = to === 'expedition' ? 'refuge' : to;
    this.persist(true);
    this.s.audio.play('transition');
    const AREA_NAMES: Record<string, string> = { crossing: 'Shattered Crossing', grove: 'Whispering Grove', refuge: 'The Hollow Refuge', expedition: 'Expedition', stacks: 'The Archivist’s Stacks' };
    ui.fade(true, L(AREA_NAMES[to] ?? ''));
    const from = this.area.id;
    this.time.delayedCall(650, () => this.scene.restart({ area: to, from, ...extra } satisfies SceneData));
  }

  private queueBeat(fn: () => Promise<void>): void {
    this.beatsPending++;
    this.area.world.player.frozen = true;
    this.beats = this.beats
      .then(fn)
      .catch((err) => console.error(err))
      .finally(() => {
        this.beatsPending--;
        if (this.beatsPending === 0 && this.area) this.area.world.player.frozen = false;
      });
  }

  private async onEchoGained(id: EchoId): Promise<void> {
    const { ui, save } = this.s;
    const p = this.area.world.player;
    await ui.echoGained(id);
    // a full Resonator: ask where the new echo goes
    if (!p.slots.includes(id)) {
      const where = await ui.askEquip(id, p.slots);
      if (where !== null) p.slots[where] = id;
    }
    save.owned = [...p.owned];
    save.slots = [p.slots[0], p.slots[1]];
    this.persist(true);
    const tips: Record<EchoId, string> = {
      ember: N('{echo} casts Ember. Those brambles look dry.'),
      blink: N('Order matters. {swap} puts Blink first: then {echo} steps toward your aim, even across fracture gaps.'),
      pulse: N('Pulse shoves heavy things. That boulder would fit the plate by the gate.'),
      mirror: N('With Mirror first, the faint trail shows what your double will replay. Wait on one plate, walk to the other, then cast.'),
      thorn: N('Thorn first raises a wall that enemies and crystal shots cannot pass. Roots also grip soil sockets.'),
      anchor: N('Anchor first fires a chain: it roots the first enemy it bites, and stops drifting stone dead.'),
      orbit: N('Orbit first gives you two cores that strike enemies and swat bombs and shards out of the air.'),
      recall: N('Recall first throws a disc that flies back along its own path. It also brings fallen things back for a while.'),
    };
    ui.hint(tips[id], 9000);
  }

  /**
   * First successful cast of a pair. The very first fusion gets the full reveal card
   * (only out of combat); later discoveries use a discreet toast so they never take
   * control away during a fight.
   */
  private async discover(a: EchoId, b: EchoId): Promise<void> {
    const { ui, save, cg, tele, audio } = this.s;
    const id = fusionId(a, b);
    if (save.fusions.includes(id)) return;
    save.fusions.push(id);
    if (save.fusions.length >= 20 && completeChallenge(save, 'scholar')) ui.hint(L('Mastery: {name}', { name: L('Scholar') }), 3000);
    this.persist(true);
    tele.mark('firstFusion');
    audio.play('fusion');
    this.view.fusionBloom(parseInt(ECHOES[b].color.slice(1), 16));
    const fighting = this.area.world.enemies.some((e) => e.active && !e.dead);
    if (save.fusions.length === 1) cg.happytime();
    if (save.fusions.length === 1 && !fighting) await ui.fusionReveal(a, b);
    else ui.discovery(a, b, save.fusions.length, allFusions().length);  }

  private contextHints(): void {
    const world = this.area.world;
    const p = world.player;
    const borrowed = this.area.id === 'expedition' && (this.area as ExpeditionArea).plan.mode === 'surge';
    if (!borrowed && (this.s.save.slots[0] !== p.slots[0] || this.s.save.slots[1] !== p.slots[1])) this.s.save.slots = [p.slots[0], p.slots[1]];
    const now = world.time;
    if (now - this.lastHintAt < 12 || world.tick % 20 !== 0) return;
    const h = this.area.hint(world);
    if (h) {
      this.lastHintAt = now;
      this.s.ui.hint(h, 6500);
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
    const rift = this.area.rift;
    const w = this.area.world;
    const at = (t: number) => prev < t && this.introT >= t;
    if (at(0.7) && rift) {
      w.fx.push({ t: 'rift', x: rift.x, y: rift.y });
      w.fx.push({ t: 'sfx', id: 'rift' });
      w.shake(4, 0.5);
      this.s.save.intro = true;
      this.persist();
    }
    if (at(2)) this.s.ui.hint(N('The Fracture is spreading. Follow the light north.'), 5000);
    if (at(6.5) && !this.moved) this.s.ui.hint(N('{move} to move.'), 5000);
    if (this.introT > 8) this.introT = -1;
  }

  // ------------------------------------------------------------------ death

  private onDeath(): void {
    if (this.dying) return;
    this.dying = true;
    const { ui, save, tele } = this.s;
    save.stats.deaths++;
    tele.death();
    if (this.area.id === 'expedition') {
      const ex = this.area as ExpeditionArea;
      if (ex.run.resolve <= 0) {
        this.finishRun(false);
        return;
      }
      ex.run.resolve--;
      ui.fade(true, L('Your echo holds...'));
      this.time.delayedCall(700, () => {
        ex.onPlayerDied();
        ex.world.player.respawn(ex.run.checkpoint.x, ex.run.checkpoint.y, ex.world);
        this.camX = ex.run.checkpoint.x;
        this.camY = ex.run.checkpoint.y;
        ui.fade(false);
        ui.hint(L('Second chance used. The next fall ends the expedition.'), 4000);
        this.dying = false;
      });
      return;
    }
    this.s.audio.setBossPhase(0);
    ui.fade(true, N('The echo fades...'));
    this.time.delayedCall(700, () => {
      const a = this.area;
      a.onPlayerDied();
      const cp = save.checkpoint && save.checkpoint.area === a.id ? save.checkpoint : a.start;
      a.world.player.respawn(cp.x, cp.y, a.world);
      this.camX = cp.x;
      this.camY = cp.y;
      ui.fade(false);
      ui.hint(L('Resonance restored. The creatures here have reset.'), 3500);
      tele.retry();
      this.dying = false;
      this.persist(true);
    });
  }

  // ------------------------------------------------------------------ menus

  private togglePause(): void {
    const { ui } = this.s;
    if (this.cinematic) return;
    if (ui.modal) {
      if (this.menuOpen && !this.mustAnswer) ui.closeModal();
      return;
    }
    this.menuOpen = true;
    this.s.audio.play('ui');
    const inRun = this.area.id === 'expedition' && !(this.area as ExpeditionArea).run.finished;
    ui.pause({
      abandon: inRun
        ? () => {
            ui.closeModal();
            this.finishRun(false);
          }
        : undefined,
      mods: inRun ? [...this.area.world.player.mods].map((m) => L(RUN_MODS[m as keyof typeof RUN_MODS]?.name ?? m)) : [],
      resume: () => ui.closeModal(),
      codex: () => {
        ui.closeModal();
        this.toggleCodex();
      },
      settings: () => this.openSettings(),
      journal: () => {
        ui.closeModal();
        this.menuOpen = true;
        const back = () => {
          ui.closeModal();
          this.togglePause();
        };
        journal(ui, this.s.save, back, () => {
          ui.closeModal();
          this.menuOpen = true;
          collection(ui, this.s.save, back, inRun ? null : (id) => this.replay(id));
        });
      },
      prologue: inRun
        ? undefined
        : () => {
            ui.closeModal();
            void this.replayPrologue();
          },
    });
  }

  private toggleCodex(title?: string): void {
    const { ui, save, tele } = this.s;
    if (this.cinematic) return;
    if (ui.modal) {
      if (this.menuOpen && !this.mustAnswer) ui.closeModal();
      return;
    }
    this.menuOpen = true;
    tele.mark('codexOpened');
    const p = this.area.world.player;
    this.s.audio.play('ui');
    ui.codex({
      owned: p.owned,
      slots: p.slots,
      discovered: new Set(save.fusions),
      revealNames: save.upgrades.includes('starmap'),
      upgrades: save.upgrades,
      title,
      setSlots: (slots) => {
        p.slots = slots;
        const borrowed = this.area.id === 'expedition' && (this.area as ExpeditionArea).plan.mode === 'surge';
        if (!borrowed) save.slots = [slots[0], slots[1]];
        this.s.audio.play('uiOk');
        this.persist();
      },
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
    const p = this.area.world.player;
    const borrowed = this.area.id === 'expedition' && (this.area as ExpeditionArea).plan.mode === 'surge';
    if (!borrowed) {
      save.owned = [...p.owned];
      save.slots = [p.slots[0], p.slots[1]];
    }
    save.upgrades = [...p.upgrades];
    store.save(save, immediate);
  }
}

