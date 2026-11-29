/**
 * What the Phase 7 secrets mean. The props in src/sim/secrets.ts only report "something was
 * touched"; this engine decides what follows, writes the save (once: every write is
 * idempotent), changes the world (opens a wall, lights a lantern, makes a relic appear) and
 * returns presentation actions for the game layer (texts, cards, scenes, sounds).
 *
 * Phaser-free: the tests drive whole secrets, clue to reward, through it.
 */
import { claim, grantCosmetic, type UnlockId } from '../game/meta.ts';
import type { SaveData } from '../game/save.ts';
import { N } from '../i18n/mark.ts';
import { syncMemories } from '../story/place.ts';
import { ECHOES } from '../sim/echo/data.ts';
import type { EchoId } from '../sim/echo/types.ts';
import { EchoTarget, Curio, SecretWall, SettleSteps, Sleeper } from '../sim/secrets.ts';
import type { World } from '../sim/World.ts';
import { CHAINS, secretById } from './data.ts';
import { anomalyBoss, BELLS_WINDOW, BRAZIERS, calmIn, CHORUS_VOICE, HOUSE_ITEMS, houseCount, LETTER_FUSION, MELODY, NOTES, STONE_ORDER } from './layout.ts';
import { syncSecrets } from './place.ts';
import { findSecret, hasFlag, hasRelic, hasSecret, setFlag, takeRelic } from './state.ts';

export type SecretAction =
  /** A short line in the hint bar. */
  | { a: 'hint'; text: string; ms?: number; params?: Record<string, string | number> }
  /** Pages in the dialogue box (a diary, a letter, an inscription). */
  | { a: 'read'; name: string; lines: string[]; params?: Record<string, string | number> }
  | { a: 'memory'; id: string }
  | { a: 'scene'; id: string }
  | { a: 'relic'; id: string }
  | { a: 'found'; id: string }
  | { a: 'chain'; id: string }
  | { a: 'clue'; n: number }
  | { a: 'shards'; n: number }
  | { a: 'cosmetic'; id: UnlockId }
  /** Decor changed (house objects, a lantern lit, flowers): redraw it. */
  | { a: 'refresh' }
  | { a: 'sfx'; id: string; x?: number; y?: number }
  /** A sung note (MIDI pitch) at x, y; `n` is the melody step shown as notches (0 = none); `tint` colours its ring. */
  | { a: 'note'; midi: number; n: number; x: number; y: number; tint?: number }
  /** The three stones draw their shape from the watching stone. */
  | { a: 'trace' }
  /** The area's boss fell: its anomalies quiet down (mist, motes). */
  | { a: 'calm' };

export interface SecretEvent {
  kind: 'curio' | 'relic' | 'zone' | 'echo';
  id: string;
  tag?: string;
  /** The fusion behind an Echo touch ("carrier>infusion"), if any. */
  src?: string;
}

/** The note the bridge watch left, given back by fire that runs backwards. */
const LETTER_TEXT = [
  N('“L. — I’m on the bridge with the Captain tonight. Don’t wait up.”'),
  N('“If the bells go wrong again, go with the others and don’t look back for me.”'),
  N('“And if you’re scared, write my name somewhere. Then I’m with you. — T.”'),
];

/** How the Chorus Crystal answers each echo you carry (the Mirror is the one it was waiting for). */
const VOICE_TEXT: Record<string, string> = {
  ember: N('The crystal answers your Ember with a warm, low voice, like a hearth. It seems to be waiting for a different voice.'),
  blink: N('The crystal answers your Blink with a quick, bright voice that skips a beat. It seems to be waiting for a different voice.'),
  pulse: N('The crystal answers your Pulse with a deep voice you feel in your chest. It seems to be waiting for a different voice.'),
  thorn: N('The crystal answers your Thorn with a rough voice with a green edge. It seems to be waiting for a different voice.'),
  anchor: N('The crystal answers your Anchor with a heavy voice that holds one note for a long time. It seems to be waiting for a different voice.'),
  orbit: N('The crystal answers your Orbit with a voice that circles its note before landing on it. It seems to be waiting for a different voice.'),
  recall: N('The crystal answers your Recall with a voice that sings its note backwards. It seems to be waiting for a different voice.'),
};

const echoTint = (id: string): number => parseInt((ECHOES[id as EchoId]?.color ?? '#c7a4ff').slice(1), 16);

/** Relics whose pickup completes a secret. */
const RELIC_SECRET: Record<string, string> = {
  'relic:toy.lantern': 'sec:grove.hollowtree',
  'relic:figurine': 'sec:refuge.islet',
  'relic:compass': 'sec:grove.camp',
};

/** Shards paid once per secret (the rest pay in relics, scarves or story). */
const SECRET_SHARDS: Record<string, number> = {
  'sec:grove.roots': 5,
  'egg:mushrooms': 15,
  'egg:melody': 25,
  'sec:crossing.braziers': 10,
  'egg:workshop': 10,
  'chain:watcher': 20,
  'chain:lit': 30,
  'chain:ninth': 20,
  'sec:crossing.letter': 20,
  'sec:crossing.chorus': 15,
  'sec:refuge.bells': 15,
  'sec:refuge.well': 15,
};

export const CLUES = ['clue.symbol', 'clue.score', 'clue.singer'] as const;
export const clueCount = (s: SaveData): number => CLUES.filter((c) => hasFlag(s, c)).length;

export class SecretEngine {
  readonly save: SaveData;
  readonly world: World;
  readonly area: string;
  /** Runtime-only puzzle progress (sequences reset when you leave the area). */
  private seq: Record<string, number> = {};
  private stir = new Set<string>();
  /** Nudges already shown this visit (each once, so a wrong try never spams the hint bar). */
  private said = new Set<string>();
  /** When each Twin Bell last rang (world time, seconds). */
  private rang: Record<string, number> = {};

  constructor(save: SaveData, world: World, area: string) {
    this.save = save;
    this.world = world;
    this.area = area;
    this.reconcile();
    syncSecrets(area, world, save);
    this.refreshSeal();
    this.initStates();
  }

  /**
   * A memory is recorded when it starts (so skipping never loses it). If the page closed
   * before its follow-up ran, the follow-up is applied here, quietly: no secret is ever lost.
   */
  private reconcile(): void {
    const s = this.save;
    const m = (id: string) => s.story.memories.includes(id);
    const quiet = (id: string) => {
      if (findSecret(s, id)) {
        const n = SECRET_SHARDS[id];
        if (n) claim(s, `secret:${id}`, n);
      }
    };
    if (m('mem:grove.camp')) quiet('sec:grove.camp');
    if (m('mem:crossing.dinner')) quiet('sec:crossing.dinner');
    if (m('mem:crossing.captain')) quiet('sec:crossing.armor');
    if (m('mem:refuge.council')) quiet('egg:council');
    if (m('mem:refuge.singer')) {
      setFlag(s, 'clue.singer');
      quiet('sec:refuge.house');
    }
    if (houseCount(s) >= HOUSE_ITEMS.length) setFlag(s, 'house.full');
    const sink: SecretAction[] = [];
    this.chains(sink);
  }

  /** Puzzles solved in an earlier visit look solved (statue open, lamps and fires lit...). */
  private initStates(): void {
    const s = this.save;
    const curio = (id: string, state: string) => {
      const c = this.curio(id);
      if (c) c.state = state;
    };
    if (hasFlag(s, 'orbit.open')) {
      curio('orbit.statue', 'open');
      for (const t of this.targets('lamp.')) t.lit = true;
    }
    if (hasFlag(s, 'drawer.open')) curio('orren.desk', 'open');
    if (s.rewardsClaimed.includes('secret:grove.cache')) curio('grove.cache', 'open');
    if (hasFlag(s, 'open:crossing.bell')) for (const t of this.targets('brazier.')) t.lit = true;
    if (hasFlag(s, 'open:grove.slab')) for (const id of STONE_ORDER) curio(id, 'lit');
    if (hasSecret(s, 'egg:mushrooms')) for (const t of this.targets('mush.')) t.lit = true;
    if (s.story.memories.includes('mem:crossing.bridge')) curio('ref.painting', 'fig');
  }

  // ------------------------------------------------------------------ helpers

  private find(id: string, out: SecretAction[]): void {
    if (!findSecret(this.save, id)) return;
    out.push({ a: 'found', id });
    const n = SECRET_SHARDS[id];
    if (n) {
      const paid = claim(this.save, `secret:${id}`, n);
      if (paid) out.push({ a: 'shards', n: paid });
    }
    this.chains(out);
  }

  private relic(id: string, out: SecretAction[]): void {
    if (!takeRelic(this.save, id)) return;
    out.push({ a: 'relic', id });
    if (RELIC_SECRET[id]) this.find(RELIC_SECRET[id], out);
    this.chains(out);
  }

  private stepDone(need: string): boolean {
    const s = this.save;
    if (need.startsWith('flag:')) return hasFlag(s, need.slice(5));
    if (need.startsWith('mem:')) return s.story.memories.includes(need);
    if (need.startsWith('scene:')) return s.story.seen.includes(need);
    if (need.startsWith('relic:')) return hasRelic(s, need);
    return hasSecret(s, need);
  }

  /** Completes any mystery chain whose three steps now hold. */
  private chains(out: SecretAction[]): void {
    for (const c of CHAINS) {
      if (hasSecret(this.save, c.id) || !c.steps.every((st) => this.stepDone(st.need))) continue;
      findSecret(this.save, c.id);
      out.push({ a: 'chain', id: c.id });
      const n = SECRET_SHARDS[c.id];
      if (n) {
        const paid = claim(this.save, `secret:${c.id}`, n);
        if (paid) out.push({ a: 'shards', n: paid });
      }
      if (c.id === 'chain:lit') out.push({ a: 'refresh' });
      if (c.id === 'chain:ninth') this.refreshSeal();
    }
  }

  private open(group: string): boolean {
    if (!setFlag(this.save, `open:${group}`)) return false;
    for (const p of this.world.props) if (p instanceof SecretWall && p.group === group) p.setOpen(this.world);
    return true;
  }

  private targets(prefix: string): EchoTarget[] {
    return this.world.props.filter((p): p is EchoTarget => p instanceof EchoTarget && p.sid.startsWith(prefix));
  }

  private curio(id: string): Curio | undefined {
    return this.world.props.find((p): p is Curio => p instanceof Curio && p.sid === id);
  }

  private sync(): void {
    syncSecrets(this.area, this.world, this.save);
    syncMemories(this.area, this.world, this.save);
  }

  /** The Ninefold Seal shows six lights plus one per clue; with all three it opens. */
  private refreshSeal(): void {
    const n = clueCount(this.save);
    for (const p of this.world.props) if (p instanceof SecretWall && p.style === 'seal') p.lights = 6 + n;
  }

  private clue(flag: string, out: SecretAction[]): void {
    if (!setFlag(this.save, flag)) return;
    out.push({ a: 'clue', n: clueCount(this.save) });
    this.refreshSeal();
    this.chains(out);
  }

  /** Re-checks things that depend on many memories (the house) after any memory. */
  private checkHouse(out: SecretAction[]): void {
    if (houseCount(this.save) >= HOUSE_ITEMS.length && setFlag(this.save, 'house.full')) out.push({ a: 'hint', text: N('Somewhere in the Refuge, an empty house is full now.'), ms: 4500 });
  }

  // ------------------------------------------------------------------ events

  handle(e: SecretEvent): SecretAction[] {
    const out: SecretAction[] = [];
    if (e.kind === 'relic') {
      this.relic(e.id, out);
      return out;
    }
    if (e.id.startsWith('mush.')) {
      if (e.tag === 'push') this.pushMushroom(Number(e.id.slice(5)), out);
      return out;
    }
    const s = this.save;
    const read = (name: string, ...lines: string[]) => out.push({ a: 'read', name, lines });
    const hint = (text: string, ms = 4500) => out.push({ a: 'hint', text, ms });
    switch (e.id) {
      // ------------------------------------------------ Whispering Grove
      case 'grove.roots':
        if (this.open('grove.roots')) {
          out.push({ a: 'sfx', id: 'burn' });
          hint(N('The dry roots burn away. There was a hollow behind them.'));
          this.find('sec:grove.roots', out);
        }
        break;
      case 'grove.drawing':
        read(N('A child’s drawing'), N('A tall woman with a lantern on a bridge. A great tree with a door in it. Under the tree, in crayon: “ME. WAITING.”'));
        break;
      case 'grove.cache': {
        const paid = claim(s, 'secret:grove.cache', 15);
        const c = this.curio('grove.cache');
        if (c) c.state = 'open';
        if (paid) {
          out.push({ a: 'shards', n: paid }, { a: 'sfx', id: 'unlock' });
          hint(N('A tin of Memory Shards, wrapped in a child’s scarf.'));
        } else hint(N('Empty now, except for the smell of old crayons.'));
        break;
      }
      case 'grove.diary':
        setFlag(s, 'tree.diary');
        read(
          N('A diary inside the tree'),
          N('Mum is on the bridge watch tonight. I’m waiting in my tree, where she always finds me.'),
          N('The bells were wrong today. Everyone ran. I stayed. She said: if you get scared, keep it lit.'),
          N('The lantern’s gone out. If you find this, light it again. It helps me remember.'),
        );
        break;
      case 'grove.lantern':
        if (setFlag(s, 'tree.lit')) {
          const t = this.targets('grove.lantern')[0];
          if (t) t.lit = true;
          setFlag(s, 'lit:grove.lantern');
          out.push({ a: 'sfx', id: 'lantern' }, { a: 'refresh' });
        }
        // the memory plays until it has played once (a fight or a reload can delay it)
        if (!s.story.memories.includes('mem:grove.waiting')) out.push({ a: 'memory', id: 'mem:grove.waiting' });
        break;
      case 'tree.inside':
        if (hasFlag(s, 'tree.lit') && !s.story.memories.includes('mem:grove.waiting')) out.push({ a: 'memory', id: 'mem:grove.waiting' });
        break;
      case 'glade.enter':
        if (!hasFlag(s, 'wisp.glade')) hint(N('The flowers here are shut tight, as if waiting for someone to bring a light.'), 4000);
        break;
      case 'wisp.arrived':
        if (setFlag(s, 'wisp.glade')) {
          out.push({ a: 'sfx', id: 'memory' }, { a: 'refresh' });
          hint(N('The little light sinks into the flowers, and every bud opens at once.'), 5000);
          this.find('sec:grove.wisp', out);
          this.sync();
        }
        break;
      case 'grove.stump':
        read(N('A carved stump'), N('Five bars cut into the bark, from short to tall. Under them, in a child’s hand: “wake them up nicely, smallest first”.'));
        break;
      case 'stones.view':
        if (!hasFlag(s, 'open:grove.slab')) {
          out.push({ a: 'trace' });
          if (setFlag(s, 'stones.seen')) hint(N('From the watching stone, the three carvings join into one shape, drawn line by line.'), 5000);
        }
        break;
      case 'stone.a':
      case 'stone.b':
      case 'stone.c':
        this.stone(e.id, out);
        break;
      case 'grove.symbol':
        read(
          N('An engraving'),
          N('A star of echo signs, cut deep: a flame, a step, a wave, a double, a thorn, a chain, a circle, a returning arc.'),
          N('Eight points. The stone has room for a ninth, and someone carved its outline, then left it empty.'),
        );
        this.clue('clue.symbol', out);
        break;
      case 'pond.stone':
        if (hasFlag(s, 'pond.held')) read(N('A worn stone'), N('“The pond remembered, and you held it.” Someone has added this line in fresh chalk. It is in your handwriting.'));
        else read(N('A worn stone'), N('“This pond remembers a bridge. Watch its surface.”'), s.owned.includes('anchor') ? N('Below, scratched later: “Hold it still while it remembers.”') : N('Below, scratched later: “Something that holds things still could keep it.”'));
        break;
      case 'pond.bridge':
        if (setFlag(s, 'pond.held')) {
          hint(N('The reflection holds. The bridge is there now, as if it always was.'), 5000);
          this.find('sec:grove.pond', out);
        }
        break;
      case 'pond.note':
        read(N('Carved by the grotto door'), N('“I built you a bridge so you would never have to swim back. Come back.”'));
        break;
      case 'camp.diary':
        read(
          N('An explorer’s diary'),
          N('Day seven. Something walks the edge of the light. Hooded. It never comes closer.'),
          N('Day nine. I waved. It had already waved. I’m leaving the compass: it only points at it now.'),
        );
        break;
      case 'camp.pack':
        if (!hasRelic(s, 'relic:compass')) {
          out.push({ a: 'sfx', id: 'unlock' });
          this.relic('relic:compass', out);
        } else hint(N('An empty pack. A map of the Grove with one spot circled: the edge of the light.'));
        break;
      case 'guard.chime':
      case 'guard.bell':
      case 'guard.acorns':
        this.guardian(e.id, out);
        break;
      case 'dev.sign':
        read(N('A signpost'), N('“This path was planned. Then someone had a better idea and forgot to tell the forest.”'));
        break;
      case 'dev.enter':
        hint(N('The forest just… stops. Behind it, someone was still building the world.'), 5000);
        this.find('egg:workshop', out);
        break;
      case 'dev.board':
        read(N('A board covered in notes'), N('“8 echoes × 7 = 56 fusions?!” “Order matters.” “Make the grass sway.” “Remember to sleep.” The last one is crossed out.'));
        break;
      case 'dev.desk':
        read(N('A cluttered desk'), N('A sketch of a girl with a teal scarf and a ring, labelled “idea #1”. Next to it, a cold drink and a list of bugs, mostly crossed out.'));
        break;
      case 'dev.crystal':
        out.push({ a: 'sfx', id: 'memory' });
        read(N('A humming crystal'), N('“Even worlds made of memories begin as a single idea.”'), N('Made with care by a small team of humans, and one very patient Resonator.'));
        break;
      case 'dev.jar':
        hint(N('A jar labelled “bugs”. The fireflies inside look very pleased with themselves.'));
        break;
      case 'dev.calendar':
        hint(N('A calendar with seven phases ticked off. The eighth square just says “?”.'));
        break;
      case 'dev.gift':
        if (grantCosmetic(s, 'scarf_sketch')) out.push({ a: 'cosmetic', id: 'scarf_sketch' }, { a: 'sfx', id: 'unlock' });
        else hint(N('The box is empty. The note inside says: “thank you for looking”.'));
        break;
      case 'grove.carving':
        read(N('A notched stone'), N('Notches in the stone, one a day, the way prisoners count. They stop at four hundred and twelve. Then, smaller: “she came back”.'));
        break;
      // the Stilled Stones: the hiding place past the settled stones
      case 'still.enter':
        if (calmIn('grove', s)) {
          hint(N('A hiding place in the brambles, just big enough for a child.'), 4000);
          this.find('sec:grove.stilled', out);
        }
        break;
      case 'still.sign':
        read(N('A board nailed to a root'), N('In careful, crooked letters: “ILO’S SPOT. NO GROWN-UPS.”'), N('The Grove kept your hiding place, even though the village around it never was.'));
        break;
      case 'still.tin': {
        const paid = claim(s, 'secret:still.tin', 15);
        if (paid) {
          out.push({ a: 'shards', n: paid }, { a: 'sfx', id: 'unlock' });
          read(N('A tin box'), N('Memory Shards, and a very serious list: “1. Hide. 2. Don’t laugh. 3. Win.”'));
        } else hint(N('The tin is empty except for the list. Rule two is underlined twice.'));
        break;
      }
      // ------------------------------------------------ Shattered Crossing
      case 'clock.face':
        if (hasFlag(s, 'open:crossing.clockdoor')) hint(N('The great clock ticks now. Nine o’clock, held forever.'));
        else hint(N('Stopped at one minute to nine. Every other clock in the Crossing tells a different hour. Its gears sit just below.'), 5500);
        break;
      case 'clock.gears':
        if (e.tag === 'recall' && this.open('crossing.clockdoor')) {
          setFlag(s, 'clock.run');
          out.push({ a: 'scene', id: 'scene:clock' }, { a: 'refresh' });
          this.find('sec:crossing.clock', out);
        }
        break;
      case 'clock.score':
        read(
          N('A page of the Chorus score'),
          N('Eight staves, one per voice, each marked with an echo sign. The hour at the top: nine.'),
          N('There is a ninth stave. Its notes were scraped off with a blade, but the paper still remembers the shape.'),
        );
        this.clue('clue.score', out);
        break;
      case 'dinner.crystal':
        out.push({ a: 'memory', id: 'mem:crossing.dinner' });
        break;
      case 'crossing.armor':
        if (!s.story.memories.includes('mem:crossing.bridge')) hint(N('An empty suit of armour, leaning on the wall. You touch it. Nothing happens.'));
        else if (!s.story.memories.includes('mem:crossing.captain')) {
          hint(N('The crest on the breastplate: a lantern over a bridge. The Captain’s crest.'), 3500);
          out.push({ a: 'memory', id: 'mem:crossing.captain' });
        } else hint(N('The Captain’s armour. Someone has left a small flower in the gauntlet.'));
        break;
      case 'lamp.1':
      case 'lamp.2':
      case 'lamp.3':
      case 'lamp.4':
        this.lamps(e.id, out);
        break;
      case 'orbit.statue':
        hint(hasFlag(s, 'orbit.open') ? N('The statue’s hand is open now, palm up, as if it finally let go.') : N('A broken statue of a dancer, one hand closed tight. Four dark crystals ring the floor before it.'));
        break;
      case 'orbit.tablet':
        read(N('A tablet'), N('“Four lamps for four bridges. A dancer lit them all in a single turn, and never once stood still.”'));
        break;
      case 'brazier.1':
      case 'brazier.2':
      case 'brazier.3':
        this.brazier(e.id, out);
        break;
      case 'bell.tools': {
        const paid = claim(s, 'secret:bell.tools', 20);
        if (paid) out.push({ a: 'shards', n: paid });
        read(N('The bell-ringer’s tools'), N('A hammer, a coil of rope, and a list of hours. The last line: “Ring early. If they hear it early, some of them will run in time.”'));
        break;
      }
      case 'bridge.tablet':
        read(N('A tablet at the broken bridge'), N('“What returns does not stay. What is held stays.”'));
        break;
      case 'bridge.span':
        if (e.tag === 'recall' && setFlag(s, 'span.seen')) hint(N('The bridge came back… and is already fading. Something has to hold it.'), 4000);
        if (e.tag === 'anchor' && setFlag(s, 'span.held')) {
          hint(N('Chained in the moment it returned, the bridge stays.'), 4500);
          this.find('sec:crossing.bridge', out);
        }
        break;
      case 'zone.viewpoint':
        if (hasFlag(s, 'span.held') && !s.story.seen.includes('scene:watcher.returns')) out.push({ a: 'scene', id: 'scene:watcher.returns' });
        break;
      case 'vista.stone':
        out.push({ a: 'scene', id: 'scene:vista' });
        break;
      case 'garden.mirror':
        out.push({ a: 'scene', id: 'scene:reflection' });
        break;
      // the Unburnt Letter
      case 'letter.board':
        read(
          N('The bridge watch’s notice board'),
          hasFlag(s, 'letter.whole')
            ? N('“Notes for the families of the watch. Collected at dawn.” One note has come back from the ash.')
            : N('“Notes for the families of the watch. Collected at dawn.” The notes burned with the board. Their ash is still here.'),
        );
        break;
      case 'letter.ashes':
        if (e.tag === 'fire') this.ashes(e.src, out);
        break;
      case 'letter.page':
        read(N('A note in a hurried hand'), ...LETTER_TEXT);
        break;
      // the Chorus Crystal
      case 'chorus.tablet':
        read(N('A tablet by the crystal'), N('“Eight voices sang in the Chorus, one for every echo. The crystal still answers each of them.”'), N('“Only one voice could sing a duet on its own.”'));
        break;
      case 'chorus.crystal':
        this.chorus(out);
        break;
      // ------------------------------------------------ the Secret Melody (crystals in two areas)
      case 'note.a':
      case 'note.d':
      case 'note.e':
      case 'note.f': {
        const n = NOTES[e.id];
        const c = this.curio(e.id);
        out.push({ a: 'note', midi: n.midi, n: n.n, x: c?.x ?? 0, y: c?.y ?? 0 });
        if (setFlag(s, `heard:${e.id}`)) hint(N('The crystal sings one note. Notches under it count how high it sings.'), 4000);
        break;
      }
      // ------------------------------------------------ Hollow Refuge
      case 'house.look': {
        const n = houseCount(s);
        if (n === 0) hint(N('An empty house. Dust, a chair, bare shelves. It feels like it is waiting to be reminded of something.'), 5000);
        else if (n < HOUSE_ITEMS.length) out.push({ a: 'hint', text: N('The shelves hold {n} things now, one for each memory you brought back. Some are still bare.'), ms: 5000, params: { n } });
        else hint(N('The house is full of what you remembered. In the middle of the room, the air is humming.'), 5000);
        break;
      }
      case 'orren.desk':
        if (!s.story.seen.includes('scene:orren.keys')) hint(N('Orren’s desk. One drawer is locked, and his mark is on the lock.'));
        else if (s.story.memories.includes('mem:refuge.regret')) hint(N('The drawer is open. Inside, sawdust and the shape of a missing roll of paper.'));
        else {
          // opened (or opened before, but its memory never played): the memory plays now
          if (setFlag(s, 'drawer.open')) out.push({ a: 'sfx', id: 'drawer' });
          const c = this.curio('orren.desk');
          if (c) c.state = 'open';
          out.push({ a: 'scene', id: 'scene:regret' });
          this.find('sec:refuge.drawer', out);
        }
        break;
      case 'refuge.seal': {
        const n = clueCount(s);
        if (hasFlag(s, 'open:refuge.seal')) hint(N('The Ninefold Seal stands open. All nine sockets are lit.'));
        else out.push({ a: 'read', name: N('A sealed door'), lines: [N('Nine sockets ring the door. {n} hold a faint light. The others are holes that hum.'), n === 0 ? N('Old records count eight echoes. This door counts nine.') : N('Every clue you find about a ninth echo lights another socket.')], params: { n: 6 + n } });
        break;
      }
      case 'ninth.resonator':
        if (!hasSecret(s, 'myst:ninth')) out.push({ a: 'scene', id: 'scene:ninth' });
        else hint(N('The ancient Resonator hums very quietly, the way something hums when it is not allowed to sing.'), 5000);
        break;
      case 'ref.score':
        read(N('A score cut into stone'), N('Six marks climb and fall: one notch, two, three, four, then three, then two. Beside it, four stone keys.'));
        break;
      case 'organ.k1':
      case 'organ.k2':
      case 'organ.k3':
      case 'organ.k4':
        this.organ(Number(e.id.slice(-1)), out);
        break;
      case 'ref.books':
        read(N('Ilse’s notebooks'), N('Lists of everything the Archive might hold, in very small writing. One page is just the word “brave”, written forty times.'));
        break;
      case 'ref.mapboard':
        hint(N('Wren’s map board. The Grove, the Crossing, and a lot of question marks where the expeditions go.'));
        break;
      case 'ref.tea':
        hint(N('Two cups of tea gone cold, a third still warm. Someone keeps setting a place for whoever comes back.'));
        break;
      case 'ref.tools':
        hint(N('Orren’s tools, cleaned and hung in order. One hook is empty and has been for a long time.'));
        break;
      case 'ref.letters':
        read(N('Letters to the Archive'), N('“Dear Archive, please keep my grandmother’s recipe.” “Dear Archive, please forget what I said to my brother.” None were answered.'));
        break;
      case 'ref.photo':
        hint(hasRelic(s, 'relic:torn.photo') ? N('Half a photograph of seven bridges. Your half fits it exactly. You leave yours beside it.') : N('Half a photograph of seven bridges and a crowd, torn down the middle.'), 5000);
        break;
      case 'ref.figures':
        hint(N('Pip’s figurines: a crystal, a knight, three bridges and a very large mushroom.'));
        break;
      case 'ref.crystal':
        hint(N('A small crystal Lyra keeps watching. She says it hums the same note as your ring.'));
        break;
      case 'ref.device':
        hint(N('A device Orren is repairing. It is a music box. He will not say whose.'));
        break;
      case 'ref.painting':
        hint(s.story.memories.includes('mem:crossing.bridge') ? N('Someone has added a figure to the painting of the bridge: a woman holding a lantern up high.') : N('An unfinished painting of a bridge in the rain. Nobody is on it yet.'), 5000);
        break;
      case 'ref.sapling':
        hint(hasSecret(s, 'chain:lit') ? N('The sapling holds a small lantern now. It is never allowed to go out.') : N('A sapling from the Grove. Nobody remembers planting it.'));
        break;
      // the Twin Bells
      case 'bell.a':
      case 'bell.b':
        if (e.tag === 'blade' || e.tag === 'ghost') this.bell(e.id, out);
        break;
      case 'bells.plaque':
        read(N('A plaque between the bells'), N('“Two bells, one signal. Rung together, they call everyone home.”'), N('Scratched underneath: “It takes two.”'));
        break;
      // the Well That Answers
      case 'well.rim':
        read(
          N('The old well'),
          hasFlag(s, 'well.awake') ? N('The water hums, very low: the same note as the sealed door in the north-east.') : N('Carved inside the rim, in letters older than the Refuge: “Knock, and it answers.”'),
        );
        break;
      case 'well.depth':
        if (e.tag === 'push') this.well(out);
        break;
      case 'zone.rain':
        break; // the game layer decides (it must never interrupt a fight)
    }
    return out;
  }

  // ------------------------------------------------------------------ puzzles

  private stone(id: string, out: SecretAction[]): void {
    if (hasFlag(this.save, 'open:grove.slab')) {
      out.push({ a: 'hint', text: N('The stone is warm. The slab behind it stays open.'), ms: 3000 });
      return;
    }
    const i = this.seq.stones ?? 0;
    const stones = this.world.props.filter((p): p is Curio => p instanceof Curio && p.sid.startsWith('stone.'));
    if (STONE_ORDER[i] === id) {
      this.seq.stones = i + 1;
      const c = stones.find((p) => p.sid === id);
      if (c) c.state = 'lit';
      out.push({ a: 'sfx', id: 'chime', x: c?.x, y: c?.y });
      if (i + 1 === STONE_ORDER.length) {
        this.seq.stones = 0;
        this.open('grove.slab');
        out.push({ a: 'sfx', id: 'stoneSlide' }, { a: 'hint', text: N('The three carvings glow together. Somewhere west, stone grinds against stone.'), ms: 5000 });
        this.find('sec:grove.stones', out);
      }
    } else if (!stones.find((p) => p.sid === id && p.state === 'lit')) {
      this.seq.stones = 0;
      for (const p of stones) p.state = '';
      out.push({ a: 'sfx', id: 'denied' });
      if (setFlag(this.save, 'stones.wrong')) out.push({ a: 'hint', text: N('The carvings go dark. The order must matter. Is there a place where they line up?'), ms: 5000 });
    }
  }

  /** Mushrooms: Pulse them shortest first. Wrong one: they close up, no harm done. */
  private pushMushroom(h: number, out: SecretAction[]): void {
    const all = this.targets('mush.');
    const next = (this.seq.mush ?? 0) + 1;
    const t = all.find((p) => p.sid === `mush.${h}`);
    if (h === next) {
      this.seq.mush = next;
      if (t) t.lit = true;
      out.push({ a: 'note', midi: [62, 65, 67, 69, 72][h - 1], n: 0, x: t?.x ?? 0, y: t?.y ?? 0 });
      if (next === 5) {
        this.seq.mush = 0;
        out.push({ a: 'scene', id: 'scene:mushrooms' });
        this.find('egg:mushrooms', out);
      }
    } else if (!t?.lit) {
      this.seq.mush = 0;
      for (const p of all) p.lit = false;
      out.push({ a: 'sfx', id: 'puff', x: t?.x, y: t?.y });
      if (setFlag(this.save, 'mush.wrong')) out.push({ a: 'hint', text: N('The mushrooms close up, offended. The carved stump seems to have an opinion about the order.'), ms: 5000 });
    }
  }

  private guardian(id: string, out: SecretAction[]): void {
    const sl = this.world.props.find((p): p is Sleeper => p instanceof Sleeper);
    if (!sl || sl.wakeT >= 0) return;
    const sfx = id === 'guard.chime' ? 'chime' : id === 'guard.bell' ? 'bellflower' : 'acorn';
    out.push({ a: 'sfx', id: sfx, x: sl.x, y: sl.y });
    this.stir.add(id);
    sl.stir = this.stir.size;
    if (this.stir.size < 3) {
      out.push({ a: 'hint', text: this.stir.size === 1 ? N('Behind the rocks, the snoring stops for a moment. Then it goes on.') : N('Something very large turns over in its sleep and grumbles.'), ms: 3000 });
      return;
    }
    this.stir.clear();
    sl.wakeT = 0;
    out.push({ a: 'scene', id: 'scene:guardian' });
    if (grantCosmetic(this.save, 'scarf_moss')) out.push({ a: 'cosmetic', id: 'scarf_moss' });
    this.find('egg:guardian', out);
  }

  private lamps(id: string, out: SecretAction[]): void {
    if (hasFlag(this.save, 'orbit.open')) return;
    const all = this.targets('lamp.');
    const t = all.find((p) => p.sid === id);
    if (t) t.litT = 6;
    out.push({ a: 'sfx', id: 'chime', x: t?.x, y: t?.y });
    if (all.length === 4 && all.every((p) => p.litT > 0)) {
      setFlag(this.save, 'orbit.open');
      for (const p of all) p.lit = true;
      const st = this.curio('orbit.statue');
      if (st) st.state = 'open';
      out.push({ a: 'sfx', id: 'solve' }, { a: 'hint', text: N('All four lamps burn at once. The statue opens its hand.'), ms: 4500 });
      this.find('sec:crossing.orbit', out);
      this.sync();
    }
  }

  private brazier(id: string, out: SecretAction[]): void {
    if (hasFlag(this.save, 'open:crossing.bell')) return;
    const order = BRAZIERS.map((b) => b[0]);
    const all = this.targets('brazier.');
    const i = this.seq.braziers ?? 0;
    const t = all.find((p) => p.sid === id);
    if (order[i] === id) {
      this.seq.braziers = i + 1;
      if (t) t.lit = true;
      out.push({ a: 'sfx', id: 'burn', x: t?.x, y: t?.y });
      if (i + 1 === order.length) {
        this.seq.braziers = 0;
        this.open('crossing.bell');
        out.push({ a: 'sfx', id: 'stoneSlide' }, { a: 'hint', text: N('The three fires burn in order. Behind them, a walled door crumbles.'), ms: 4500 });
        this.find('sec:crossing.braziers', out);
      }
    } else if (!t?.lit) {
      this.seq.braziers = 0;
      for (const p of all) p.lit = false;
      out.push({ a: 'sfx', id: 'puff', x: t?.x, y: t?.y });
      if (setFlag(this.save, 'braziers.wrong')) out.push({ a: 'hint', text: N('The fires gutter out together. The marks at their feet count something.'), ms: 4500 });
    }
  }

  private organ(n: number, out: SecretAction[]): void {
    const c = this.curio(`organ.k${n}`);
    const midi = Object.values(NOTES).find((x) => x.n === n)!.midi;
    out.push({ a: 'note', midi, n, x: c?.x ?? 0, y: c?.y ?? 0 });
    const i = this.seq.organ ?? 0;
    if (MELODY[i] === n) {
      this.seq.organ = i + 1;
      if (i + 1 === MELODY.length) {
        this.seq.organ = 0;
        setFlag(this.save, 'heart.sings');
        out.push({ a: 'scene', id: 'scene:melody' }, { a: 'refresh' });
        this.find('egg:melody', out);
      }
    } else this.seq.organ = MELODY[0] === n ? 1 : 0;
  }

  /** Each nudge once per visit. */
  private nudge(key: string, text: string, out: SecretAction[], ms = 5000): void {
    if (this.said.has(key)) return;
    this.said.add(key);
    out.push({ a: 'hint', text, ms });
  }

  /**
   * The Unburnt Letter: only fire forged to turn back (Ember carried, Recall infused) gives
   * the page back. Near misses explain themselves: the right carrier, the right pair in the
   * wrong order, plain fire.
   */
  private ashes(src: string | undefined, out: SecretAction[]): void {
    if (hasFlag(this.save, 'letter.whole')) return;
    const t = this.targets('letter.ashes')[0];
    if (src === LETTER_FUSION) {
      setFlag(this.save, 'letter.whole');
      if (t) t.removed = true;
      out.push({ a: 'sfx', id: 'rewind', x: t?.x, y: t?.y }, { a: 'hint', text: N('The fire runs backwards. The ash folds itself into a page.'), ms: 4500 });
      this.sync();
      out.push({ a: 'read', name: N('A note in a hurried hand'), lines: [...LETTER_TEXT] });
      this.find('sec:crossing.letter', out);
      return;
    }
    if (t) t.litT = 1.2;
    if (src?.startsWith('ember>')) this.nudge('ash.forged', N('The ashes glow brighter: forged fire. But it still only goes forward.'), out);
    else if (src?.startsWith('recall>')) this.nudge('ash.almost', N('The ashes stir, as if they nearly remembered being paper. The fire has to be the one that turns back.'), out);
    else this.nudge('ash.flare', N('The ashes flare, then settle. Fire only ever goes one way.'), out);
  }

  /**
   * The Chorus Crystal sings the voice of each echo you carry (slot 1, then slot 2). Carrying
   * the Mirror it sings with itself, a duet from one voice, and shows the Chorus.
   */
  private chorus(out: SecretAction[]): void {
    const c = this.curio('chorus.crystal');
    const x = c?.x ?? 0;
    const y = c?.y ?? 0;
    const carried = this.world.player.slots.filter((id): id is EchoId => !!id);
    if (!carried.length) {
      out.push({ a: 'hint', text: N('The crystal is silent, as if it were listening for an echo you are not carrying.'), ms: 4500 });
      return;
    }
    for (const id of carried) out.push({ a: 'note', midi: CHORUS_VOICE[id], n: 0, x, y, tint: echoTint(id) });
    if (carried.includes('mirror')) {
      // the double: the same voice again, a fifth above
      out.push({ a: 'note', midi: CHORUS_VOICE.mirror + 7, n: 0, x, y: y - 8, tint: echoTint('mirror') });
      if (!hasSecret(this.save, 'sec:crossing.chorus')) {
        out.push({ a: 'scene', id: 'scene:chorus' });
        this.find('sec:crossing.chorus', out);
      } else out.push({ a: 'hint', text: N('The crystal sings with itself again, softly, as if it remembered you.'), ms: 4000 });
      return;
    }
    out.push({ a: 'hint', text: VOICE_TEXT[carried[0]], ms: 5500 });
  }

  /** The Twin Bells: two strikes within BELLS_WINDOW seconds call everyone home. */
  private bell(id: string, out: SecretAction[]): void {
    const t = this.targets(id)[0];
    out.push({ a: 'sfx', id: 'bell', x: t?.x, y: t?.y });
    if (t) t.litT = 0.8;
    if (hasFlag(this.save, 'bells.rung')) return;
    const now = this.world.time;
    this.rang[id] = now;
    const other = this.rang[id === 'bell.a' ? 'bell.b' : 'bell.a'];
    if (other !== undefined && now - other <= BELLS_WINDOW) {
      setFlag(this.save, 'bells.rung');
      for (const b of this.targets('bell.')) {
        b.lit = true;
        setFlag(this.save, `lit:${b.sid}`);
      }
      out.push({ a: 'scene', id: 'scene:bells' });
      this.find('sec:refuge.bells', out);
      return;
    }
    this.nudge('bell.alone', N('The bell rings alone. Across the path, its twin stays silent.'), out, 4000);
  }

  /** The Well That Answers: a Pulse wakes what sleeps at the bottom (once; later it only hums back). */
  private well(out: SecretAction[]): void {
    const t = this.targets('well.depth')[0];
    const x = t?.x ?? 0;
    const y = t?.y ?? 0;
    out.push({ a: 'note', midi: 45, n: 0, x, y, tint: 0xa98cff });
    if (!setFlag(this.save, 'well.awake')) return;
    out.push({ a: 'sfx', id: 'hum', x, y }, { a: 'refresh' });
    out.push({
      a: 'read',
      name: N('The old well'),
      lines: [N('Far below, something answers the knock: one deep note, then light rising through the water.'), N('A bucket comes up on its own. In it, Memory Shards and a stone of dark slate that hums.')],
    });
    this.find('sec:refuge.well', out);
  }

  // ------------------------------------------------------------------ after scenes and memories

  /** An Echo Memory finished playing (first time or not). */
  onMemory(id: string): SecretAction[] {
    const out: SecretAction[] = [];
    if (id === 'mem:grove.waiting') setFlag(this.save, 'tree.memory');
    if (id === 'mem:crossing.bridge') {
      const c = this.curio('ref.painting');
      if (c) c.state = 'fig';
    }
    if (id === 'mem:grove.camp') this.find('sec:grove.camp', out);
    if (id === 'mem:crossing.dinner') this.find('sec:crossing.dinner', out);
    if (id === 'mem:crossing.captain') this.find('sec:crossing.armor', out);
    if (id === 'mem:refuge.singer') {
      this.clue('clue.singer', out);
      this.find('sec:refuge.house', out);
    }
    if (id === 'mem:refuge.council') this.find('egg:council', out);
    this.checkHouse(out);
    this.chains(out);
    this.sync();
    out.push({ a: 'refresh' });
    return out;
  }

  /** A story scene finished. */
  onScene(id: string): SecretAction[] {
    const out: SecretAction[] = [];
    if (id === 'scene:ninth') {
      this.find('myst:ninth', out);
      if (grantCosmetic(this.save, 'scarf_ninth')) out.push({ a: 'cosmetic', id: 'scarf_ninth' });
    }
    if (id === 'scene:reflection') this.find('egg:reflection', out);
    if (id === 'scene:seal' || id === 'scene:regret' || id === 'scene:ninth') out.push({ a: 'refresh' });
    this.chains(out);
    this.sync();
    return out;
  }

  /**
   * A boss fell. In its area the anomalies quiet down: the violet motes and mist fade and the
   * Stilled Stones settle into a path. The decor reads the same thing from the save on reload.
   */
  onBoss(id: string): SecretAction[] {
    const out: SecretAction[] = [];
    if (anomalyBoss(this.area) !== id) return out;
    for (const p of this.world.props) if (p instanceof SettleSteps) p.settle(this.world);
    out.push({ a: 'calm' }, { a: 'refresh' });
    out.push({ a: 'hint', text: this.area === 'grove' ? N('The Grove feels quieter. Near where you woke, stones settle into the water.') : N('The violet mist thins. The Crossing breathes a little easier.'), ms: 6000 });
    return out;
  }

  /** The seal opens (with its scene) when all three clues are in and you are in the Refuge. */
  sealReady(): boolean {
    return this.area === 'refuge' && clueCount(this.save) === CLUES.length && !hasFlag(this.save, 'open:refuge.seal');
  }

  openSeal(): void {
    this.open('refuge.seal');
    this.refreshSeal();
  }
}

/** For the Archive: a secret's display data. */
export const secretName = (id: string): string => secretById(id)?.name ?? id;
