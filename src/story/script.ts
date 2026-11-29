/**
 * Chapter One, "The Forgotten Futures": every conversation, Echo Memory and story scene as
 * data. The canon lives in docs/STORY_BIBLE.md; ids and triggers in docs/NARRATIVE_FLOW.md.
 *
 * Strings are English sources marked with N() (the Italian lives in src/i18n/it.ts).
 * Apostrophes are typographic (’) so every line stays a plain single-quoted literal.
 */
import { N } from '../i18n/mark.ts';
import { chorusSlots } from '../secrets/layout.ts';
import { ECHOES } from '../sim/echo/data.ts';
import { ALL_ECHOES } from '../sim/echo/types.ts';
import type { CharacterId } from './state.ts';

export type Speaker = CharacterId | 'knight' | 'voice' | 'oda' | 'wren' | 'ilse' | 'pip' | 'ilo';
export type Mood = 'neutral' | 'smile' | 'worried';

export interface Line {
  who: Speaker;
  text: string;
  mood?: Mood;
  /** Display name override (memory voices: "A keeper", "A child"...). */
  name?: string;
}

export interface ChoiceDef {
  key: string;
  prompt: string;
  options: { value: string; text: string; reply: Line[] }[];
}

export interface Talk {
  id: string;
  lines: Line[];
  choice?: ChoiceDef;
}

export const SPEAKER_NAMES: Record<Speaker, string> = {
  lyra: N('Lyra'),
  orren: N('Orren'),
  watcher: N('The Watcher'),
  archivist: N('The Archivist'),
  knight: N('The Knight'),
  voice: N('A voice'),
  oda: N('Oda'),
  wren: N('Wren'),
  ilse: N('Ilse'),
  pip: N('Pip'),
  ilo: N('Ilo'),
};

const line = (who: Speaker, text: string, mood: Mood = 'neutral', name?: string): Line => ({ who, text, mood, ...(name ? { name } : {}) });

// ------------------------------------------------------------------ conversations

export const TALKS: Record<string, Talk> = {
  'talk:lyra.meet': {
    id: 'talk:lyra.meet',
    lines: [
      line('lyra', N('Don’t swing that at me. I’m the friendly kind of strange.'), 'smile'),
      line('lyra', N('That ring is a Resonator. Old make. There’s a name scratched inside… Ilo?')),
      line('lyra', N('The emberling stopped when it saw you. They don’t stop. They don’t look at anyone.'), 'worried'),
      line('lyra', N('I’m Lyra. I collect what the Fracture leaves behind. Looks like it left you.'), 'smile'),
      line('lyra', N('North is the meadow, then the old Crossing. Follow the light. I always find the loud ones.')),
    ],
  },
  'talk:lyra.grove': {
    id: 'talk:lyra.grove',
    lines: [line('lyra', N('The brambles won’t move for a blade. They do move for fire. Most things do.'), 'smile')],
  },
  'talk:lyra.hollow': {
    id: 'talk:lyra.hollow',
    lines: [
      line('lyra', N('You fight like someone who learned it twice.')),
      line('lyra', N('Some of them looked at you like they’d lost you once.'), 'worried'),
      line('lyra', N('Maybe you lived here before the Fracture. Maybe you’re older than you look.')),
      line('lyra', N('You don’t look a day over lost, though.'), 'smile'),
    ],
  },
  'talk:lyra.ruins': {
    id: 'talk:lyra.ruins',
    lines: [
      line('lyra', N('Seven cities met here. Now it’s seven ways to fall.')),
      line('lyra', N('My mother wrote about this place. Pages about a “Chorus”. She never said what it sang.')),
      line('lyra', N('Whatever broke the world didn’t break by accident. Accidents don’t leave notes.'), 'worried'),
      line('lyra', N('Go on. The bridges only bite if you hesitate.'), 'smile'),
    ],
  },
  'talk:lyra.crossing': {
    id: 'talk:lyra.crossing',
    lines: [line('lyra', N('If a crystal hums when you pass, touch it. Then tell me everything. Slowly.'), 'smile')],
  },
  'talk:orren.meet': {
    id: 'talk:orren.meet',
    lines: [
      line('orren', N('Put it on the bench. The ring, not your hand. Slowly.')),
      line('orren', N('That notch on the band is my mark. I made this.'), 'worried'),
      line('orren', N('I remember every Resonator I ever built. I don’t remember this one.'), 'worried'),
      line('orren', N('The core is tired, not broken. Two echoes at a time: the first gives the shape, the second answers.')),
      line('orren', N('Oda will show you the dummies. I need to sit down for a minute.')),
    ],
  },
  'talk:orren.keys': {
    id: 'talk:orren.keys',
    lines: [
      line('orren', N('Three keys. The Archive will open for you, so I owe you the truth first.')),
      line('orren', N('Before the Fracture I built a Resonator for the Chorus. Tall as a door. It could hold a whole future.'), 'worried'),
      line('orren', N('They wanted a future where the lower city lived. I wanted to see if it could be done.')),
      line('orren', N('We both got our wish. Whatever the Archivist tells you, I was the one with the hammer.'), 'worried'),
    ],
  },
  'talk:lyra.refuge': {
    id: 'talk:lyra.refuge',
    lines: [
      line('lyra', N('You climbed the Spire. I took the stairs. There are stairs.'), 'smile'),
      line('lyra', N('Can I see your scarf? …Sorry. The pattern. I know it, and I don’t.'), 'worried'),
      line('lyra', N('Every morning I write a name before I forget it. Teo. I don’t know whose it is.'), 'worried'),
      line('lyra', N('If that ring can bring back what was erased, I need to know. That’s all. That’s my whole secret.')),
    ],
  },
  'talk:archivist.enter': {
    id: 'talk:archivist.enter',
    lines: [
      line('archivist', N('You carry a future that was not kept.')),
      line('archivist', N('I recorded the day it was erased. Every voice. I will not record it twice.')),
      line('archivist', N('Show me what you are, and I will show it back to you.')),
    ],
  },
  'talk:archivist.lastpage': {
    id: 'talk:archivist.lastpage',
    lines: [
      line('archivist', N('Enough. My name was Vael. I kept this Archive when it still had readers.'), 'worried'),
      line('archivist', N('We saw the lower city burn in every future. So the Chorus stitched one where it didn’t. I voted no.')),
      line('archivist', N('It held for eleven years. Children were born in it. You were born in it.')),
      line('archivist', N('Then the world kept the only line it could, and the rest became echoes. Everyone else.'), 'worried'),
      line('archivist', N('This is the Last Page, the score they forged it from. Read it and you will remember. That future will grow louder.')),
    ],
    choice: {
      key: 'memory',
      prompt: N('The Last Page'),
      options: [
        { value: 'keep', text: N('Remember.'), reply: [line('archivist', N('Then remember carefully. Some memories remember you back.'))] },
        { value: 'seal', text: N('Let it rest.'), reply: [line('archivist', N('Then it rests. I will keep watch a little longer.'))] },
      ],
    },
  },
  'talk:lyra.after.keep': {
    id: 'talk:lyra.after.keep',
    lines: [
      line('lyra', N('You saw the bridge. And him. Teo was real.'), 'worried'),
      line('lyra', N('Thank you for carrying his scarf this far. Now I know what to write under the name.'), 'smile'),
    ],
  },
  'talk:lyra.after.seal': {
    id: 'talk:lyra.after.seal',
    lines: [
      line('lyra', N('You let it rest. I’m angry, and I think you were right.'), 'worried'),
      line('lyra', N('Then I’ll remember him the slow way. One name a morning.')),
    ],
  },
  'talk:orren.after.keep': {
    id: 'talk:orren.after.keep',
    lines: [line('orren', N('You read it. I can tell by how you hold the ring. Be careful what remembers you back.'), 'worried')],
  },
  'talk:orren.after.seal': {
    id: 'talk:orren.after.seal',
    lines: [line('orren', N('You let it rest. Good. Some doors I built should stay shut.'))],
  },
};

/** Repeatable short lines once the important conversation has happened. */
export function idleLine(who: 'lyra' | 'orren', ctx: { area: string; keys: number; choice: string | null; archivist: boolean }): Line {
  if (who === 'orren') {
    if (ctx.choice === 'keep') return line('orren', N('The Heart hums in a key I don’t know. I keep listening anyway.'));
    if (ctx.choice === 'seal') return line('orren', N('Quiet Heart, quiet hammer. I could get used to it.'));
    if (ctx.keys < 3) return line('orren', N('The Table sends you where the Fracture is loose. Bring back keys, not scars.'));
    return line('orren', N('Order matters more than power. Swap them, and the same two echoes become something else.'));
  }
  if (ctx.area === 'grove') return line('lyra', N('The brambles won’t move for a blade. They do move for fire. Most things do.'), 'smile');
  if (ctx.area === 'crossing') return line('lyra', N('If a crystal hums when you pass, touch it. Then tell me everything. Slowly.'), 'smile');
  if (ctx.choice) return line('lyra', N('One name a morning. It’s easier now that I know his face.'), 'smile');
  if (ctx.keys < 3) return line('lyra', N('Ilse says the Archive has a page for everyone. I want to read mine. And one more.'));
  return line('lyra', N('The gate is open. I’ll be right here, being brave from a distance.'), 'smile');
}

// ------------------------------------------------------------------ villagers

export function villagerLineV6(who: string, s: { runs: number; keys: number; archivist: boolean; choice: string | null }): string {
  switch (who) {
    case 'carto':
      if (s.runs === 0) return N('Wren: The Table shows where the Fracture is loose today. It changes every time. So do I, when I’m hungry.');
      if (s.keys < 3) return N('Wren: Each kind of expedition hides a Memory Key the first time you clear it. The Archive wants all three.');
      return N('Wren: Today’s Daily Fracture is the same for everyone who plays today. No pressure. Well, some.');
    case 'scribe':
      if (!s.archivist) return N('Ilse: The Archivist keeps every action anyone ever made. It will keep yours. Give it something worth reading.');
      if (s.choice === 'keep') return N('Ilse: The Heart has a violet vein now. I’ve started a new page for it. It keeps getting longer.');
      return N('Ilse: The Archive is quiet now. I didn’t know quiet could be this loud.');
    case 'kid':
      if (s.archivist) return N('Pip: The big crystal hums now! Listen! No, closer!');
      return N('Pip: I counted the cracks in the crystal. Forty-one. Tomorrow I’ll count them again.');
    case 'smith':
      return N('Oda: Orren taught me to listen to metal before I hit it. He never says what it told him.');
  }
  return '…';
}

// ------------------------------------------------------------------ cinematics

/** Positions are in tiles; seconds for durations. */
export type ActorSprite = 'lyra' | 'orren' | 'watcher' | 'knight' | 'child' | 'teo' | 'keeper' | 'villager' | 'smith' | 'hero' | 'archivist' | 'bram' | 'scribe' | 'kid' | 'ancient';

/** Phase 7 "stage" commands: weather, light and visions drawn by the renderer (see GameScene.stage). */
export type StageCmd =
  | 'rain'
  | 'rainFreeze'
  | 'rainResume'
  | 'flash'
  | 'grade'
  | 'shatter'
  | 'orbitEchoes'
  | 'vista'
  | 'vistaOff'
  | 'silence'
  | 'shaft'
  | 'heroTo'
  | 'distort'
  | 'reflection'
  | 'heartSing'
  | 'mushDance'
  | 'sleeperWake'
  | 'cupDown'
  | 'crack'
  | 'sealOpen'
  | 'clockRun'
  | 'notes'
  /** The Chorus Crystal: eight voices sing in turn around it; the ninth place stays empty. */
  | 'chorus'
  /** The Twin Bells swing and every villager turns towards the plaza. */
  | 'bells'
  /** Ends every stage effect (called by the Director when a scene ends or is skipped). */
  | 'reset';

export type Step =
  | { k: 'wait'; s: number }
  | { k: 'cam'; x: number; y: number; s: number }
  | { k: 'follow'; s: number }
  | { k: 'fade'; to: number; s: number }
  | { k: 'memory'; on: boolean }
  | { k: 'bars'; on: boolean }
  | { k: 'actor'; id: string; sprite: ActorSprite; x: number; y: number; ghost?: boolean; flip?: boolean; s?: number; tint?: number; alpha?: number }
  | { k: 'move'; id: string; x: number; y: number; s: number; wait?: boolean }
  | { k: 'pose'; id: string; frame: 0 | 1 | 2 }
  | { k: 'remove'; id: string; s?: number }
  | { k: 'say'; line: Line; s?: number }
  | { k: 'talk'; id: string }
  | { k: 'sfx'; id: string }
  | { k: 'music'; track: string }
  | { k: 'fx'; t: 'rift' | 'upgrade' | 'spawn'; x: number; y: number }
  | { k: 'shake'; a: number; s: number }
  | { k: 'title'; text: string; sub?: string; s: number }
  /** Moderate camera zoom (1 = normal); always reset when the scene ends. */
  | { k: 'zoom'; to: number; s: number }
  | { k: 'stage'; cmd: StageCmd; x?: number; y?: number; v?: number; s?: number }
  /** A small bubble over an actor (or 'hero'): ? ! … ♪ */
  | { k: 'emote'; id: string; icon: string; s?: number };

export type Effect = { meet: CharacterId } | { memory: string } | { discovery: string };

export interface Cinematic {
  id: string;
  steps: Step[];
  /** Applied once when the scene starts (idempotent); skipping never loses them. */
  effects?: Effect[];
  /** Ambient scenes keep the HUD and skip the letterbox. */
  ambient?: boolean;
}

const ghost = (id: string, sprite: ActorSprite, x: number, y: number, flip = false): Step => ({ k: 'actor', id, sprite, x, y, ghost: true, flip, s: 0.6 });

export const SCENES: Record<string, Cinematic> = {
  // ---- Act I
  'scene:lyra': {
    id: 'scene:lyra',
    effects: [{ meet: 'lyra' }, { discovery: N('A stranger read your name inside the Resonator: Ilo.') }],
    steps: [
      { k: 'bars', on: true },
      { k: 'actor', id: 'lyra', sprite: 'lyra', x: 10.5, y: 16.5, s: 0.3 },
      { k: 'cam', x: 12, y: 18.5, s: 0.9 },
      { k: 'move', id: 'lyra', x: 12.5, y: 18.5, s: 0.9, wait: true },
      { k: 'talk', id: 'talk:lyra.meet' },
      { k: 'follow', s: 0.6 },
      { k: 'bars', on: false },
    ],
  },
  'scene:watcher.gap': {
    id: 'scene:watcher.gap',
    ambient: true,
    effects: [{ meet: 'watcher' }],
    steps: [
      { k: 'actor', id: 'w', sprite: 'watcher', x: 37, y: 18.5, s: 0.8 },
      { k: 'cam', x: 34, y: 19.5, s: 0.8 },
      { k: 'wait', s: 0.6 },
      { k: 'pose', id: 'w', frame: 1 },
      { k: 'sfx', id: 'rift' },
      { k: 'wait', s: 1.1 },
      { k: 'remove', id: 'w', s: 0.7 },
      { k: 'follow', s: 0.6 },
    ],
  },
  'scene:rootbound': {
    id: 'scene:rootbound',
    ambient: true,
    steps: [
      { k: 'cam', x: 67.5, y: 34, s: 0.9 },
      { k: 'shake', a: 3, s: 0.6 },
      { k: 'say', line: line('voice', N('The roots tighten around the old tree, as if something might take it.'), 'neutral', N('The Grove')), s: 2.6 },
      { k: 'follow', s: 0.6 },
    ],
  },
  // ---- Act II
  'scene:ruins': {
    id: 'scene:ruins',
    effects: [{ discovery: N('The Crossing joined seven cities. Lyra’s mother wrote about a “Chorus”.') }],
    steps: [
      { k: 'bars', on: true },
      { k: 'cam', x: 32, y: 40, s: 1.6 },
      { k: 'cam', x: 32, y: 31, s: 2.2 },
      { k: 'actor', id: 'lyra', sprite: 'lyra', x: 34, y: 45.5, s: 0.4 },
      { k: 'cam', x: 33, y: 45, s: 1.4 },
      { k: 'talk', id: 'talk:lyra.ruins' },
      { k: 'follow', s: 0.6 },
      { k: 'bars', on: false },
    ],
  },
  'scene:knight': {
    id: 'scene:knight',
    steps: [
      { k: 'bars', on: true },
      { k: 'cam', x: 19, y: 6.5, s: 1 },
      { k: 'sfx', id: 'slashHeavy' },
      { k: 'wait', s: 0.5 },
      { k: 'sfx', id: 'slashHeavy' },
      { k: 'say', line: line('knight', N('Hold the line.')), s: 2.2 },
      { k: 'follow', s: 0.5 },
      { k: 'bars', on: false },
    ],
  },
  'scene:watcher.bridge': {
    id: 'scene:watcher.bridge',
    ambient: true,
    effects: [{ meet: 'watcher' }],
    steps: [
      { k: 'actor', id: 'w', sprite: 'watcher', x: 19, y: 3, s: 0.9 },
      { k: 'cam', x: 19, y: 4.5, s: 0.9 },
      { k: 'wait', s: 1.6 },
      { k: 'remove', id: 'w', s: 0.9 },
      { k: 'follow', s: 0.6 },
    ],
  },
  // ---- Act III
  'scene:orren': {
    id: 'scene:orren',
    effects: [{ meet: 'orren' }, { discovery: N('Orren knows the mark on your Resonator. He doesn’t remember making it.') }],
    steps: [{ k: 'bars', on: true }, { k: 'talk', id: 'talk:orren.meet' }, { k: 'bars', on: false }],
  },
  'scene:lyra.refuge': {
    id: 'scene:lyra.refuge',
    effects: [{ discovery: N('Lyra writes a name every morning: Teo. She recognised your scarf.') }],
    steps: [{ k: 'bars', on: true }, { k: 'talk', id: 'talk:lyra.refuge' }, { k: 'bars', on: false }],
  },
  'scene:orren.keys': {
    id: 'scene:orren.keys',
    effects: [{ discovery: N('Orren built the Resonator the Chorus used to forge a future.') }],
    steps: [{ k: 'bars', on: true }, { k: 'talk', id: 'talk:orren.keys' }, { k: 'bars', on: false }],
  },
  'scene:archive': {
    id: 'scene:archive',
    effects: [{ meet: 'archivist' }],
    steps: [
      { k: 'bars', on: true },
      { k: 'cam', x: 20, y: 14, s: 1.2 },
      { k: 'talk', id: 'talk:archivist.enter' },
      { k: 'follow', s: 0.5 },
      { k: 'bars', on: false },
    ],
  },
  // ---- Act IV
  'scene:lastpage': {
    id: 'scene:lastpage',
    effects: [{ discovery: N('You were born in a future the world did not keep.') }],
    steps: [
      { k: 'bars', on: true },
      { k: 'music', track: 'memory' },
      { k: 'talk', id: 'talk:archivist.lastpage' },
      { k: 'bars', on: false },
    ],
  },
};

/** The end of Chapter One, in the Refuge, after the Heart has mended. */
SCENES['scene:end'] = {
  id: 'scene:end',
  steps: [
    { k: 'bars', on: true },
    { k: 'cam', x: 25, y: 18.5, s: 1 },
    { k: 'title', text: N('The Forgotten Futures'), sub: N('Chapter One'), s: 3.4 },
    { k: 'actor', id: 'w', sprite: 'watcher', x: 37, y: 4.6, s: 1 },
    { k: 'cam', x: 35, y: 8, s: 1.8 },
    { k: 'wait', s: 1.4 },
    { k: 'remove', id: 'w', s: 1.2 },
    { k: 'wait', s: 0.6 },
    { k: 'title', text: N('Ilo — entry two: not yet written.'), sub: N('The Archive'), s: 3.4 },
    { k: 'title', text: N('The story continues.'), sub: '', s: 2.4 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

// ------------------------------------------------------------------ Phase 7 cinematics (docs/CINEMATIC_EXPANSION.md)

/** C1: rain over the quiet pool; the drops stop, a small figure crosses, then the rain falls again. */
SCENES['scene:rain'] = {
  id: 'scene:rain',
  effects: [{ discovery: N('In the Grove, the rain stopped in mid-air while a small figure with a lantern crossed the pool.') }],
  steps: [
    { k: 'bars', on: true },
    { k: 'stage', cmd: 'silence' },
    { k: 'cam', x: 50, y: 33, s: 1.4 },
    { k: 'stage', cmd: 'rain', v: 1 },
    { k: 'wait', s: 2.4 },
    { k: 'zoom', to: 1.12, s: 1.6 },
    { k: 'stage', cmd: 'rainFreeze' },
    { k: 'sfx', id: 'freeze' },
    { k: 'wait', s: 1 },
    { k: 'actor', id: 'shade', sprite: 'bram', x: 46.2, y: 32.2, s: 1, tint: 0x9aa6b8, alpha: 0.75 },
    { k: 'move', id: 'shade', x: 49.4, y: 32, s: 2.4, wait: true },
    { k: 'pose', id: 'shade', frame: 2 },
    { k: 'wait', s: 1.4 },
    { k: 'emote', id: 'hero', icon: '…' },
    { k: 'pose', id: 'shade', frame: 0 },
    { k: 'move', id: 'shade', x: 53, y: 31.4, s: 2 },
    { k: 'remove', id: 'shade', s: 1.4 },
    { k: 'wait', s: 0.8 },
    { k: 'stage', cmd: 'rainResume' },
    { k: 'zoom', to: 1, s: 1.4 },
    { k: 'wait', s: 1.8 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

/** C3: the Watcher on a distant bridge; a distortion; for an instant, your own silhouette where it stood. */
SCENES['scene:watcher.returns'] = {
  id: 'scene:watcher.returns',
  effects: [{ meet: 'watcher' }, { discovery: N('The Watcher stood on the arrival bridge. When it vanished, your own shape stood there for a moment.') }],
  steps: [
    { k: 'bars', on: true },
    { k: 'cam', x: 54, y: 39.5, s: 0.6 },
    { k: 'actor', id: 'w', sprite: 'watcher', x: 32, y: 38.4, s: 0.1 },
    { k: 'cam', x: 33, y: 38, s: 2.4 },
    { k: 'zoom', to: 1.25, s: 1.2 },
    { k: 'wait', s: 0.8 },
    { k: 'pose', id: 'w', frame: 1 },
    { k: 'wait', s: 0.6 },
    { k: 'zoom', to: 1, s: 0.6 },
    { k: 'cam', x: 53.5, y: 40, s: 1.2 },
    { k: 'stage', cmd: 'heroTo', x: 52.6, y: 40.2, s: 0.8 },
    { k: 'emote', id: 'hero', icon: '!' },
    { k: 'cam', x: 33, y: 38, s: 0.9 },
    { k: 'stage', cmd: 'distort', x: 32, y: 38.4 },
    { k: 'sfx', id: 'rift' },
    { k: 'remove', id: 'w', s: 0.15 },
    { k: 'actor', id: 'sil', sprite: 'hero', x: 32, y: 38.4, s: 0.08, tint: 0x3a2a66, alpha: 0.9 },
    { k: 'wait', s: 0.45 },
    { k: 'remove', id: 'sil', s: 0.25 },
    { k: 'wait', s: 0.9 },
    { k: 'follow', s: 1 },
    { k: 'bars', on: false },
  ],
};

/** The viewpoint: an optional panorama of the ruins (repeatable from the viewing stone). */
SCENES['scene:vista'] = {
  id: 'scene:vista',
  steps: [
    { k: 'bars', on: true },
    { k: 'zoom', to: 0.85, s: 1 },
    { k: 'cam', x: 45, y: 44, s: 2.2 },
    { k: 'cam', x: 32, y: 31, s: 2.6 },
    { k: 'cam', x: 32, y: 19, s: 2.4 },
    { k: 'cam', x: 19, y: 6, s: 2.6 },
    { k: 'cam', x: 19, y: 1.5, s: 1.6 },
    { k: 'wait', s: 0.8 },
    { k: 'zoom', to: 1, s: 1 },
    { k: 'follow', s: 1.6 },
    { k: 'bars', on: false },
  ],
};

/** C4: Orren's Regret. The memory, then the present: one line. */
SCENES['scene:regret'] = {
  id: 'scene:regret',
  effects: [{ memory: 'mem:refuge.regret' }, { discovery: N('Orren drew two Resonators the night of the Fracture. He remembers finishing one.') }],
  steps: [
    { k: 'bars', on: true },
    { k: 'memory', on: true },
    { k: 'sfx', id: 'memory' },
    { k: 'cam', x: 7, y: 11, s: 0.8 },
    { k: 'title', text: N('Orren’s Regret'), sub: N('Echo Memory'), s: 1.6 },
    { k: 'actor', id: 'ring', sprite: 'ancient', x: 8.6, y: 11.4, ghost: true, s: 0.6 },
    { k: 'actor', id: 'o', sprite: 'orren', x: 6.6, y: 11.4, ghost: true, s: 0.6, tint: 0xe0d0ff },
    // the work: a hammer on brass, again and again, through the night
    { k: 'wait', s: 0.6 },
    { k: 'move', id: 'o', x: 7.6, y: 11.5, s: 0.7, wait: true },
    { k: 'sfx', id: 'tink' },
    { k: 'fx', t: 'spawn', x: 8.2, y: 11 },
    { k: 'wait', s: 0.7 },
    { k: 'sfx', id: 'tink' },
    { k: 'fx', t: 'spawn', x: 8.4, y: 10.8 },
    { k: 'wait', s: 0.7 },
    { k: 'say', line: line('orren', N('Steady. The core takes a whole future. Steady…'), 'neutral', N('A younger Orren')), s: 2.6 },
    { k: 'sfx', id: 'hum' },
    { k: 'fx', t: 'upgrade', x: 8.6, y: 10.6 },
    { k: 'zoom', to: 1.2, s: 1.4 },
    { k: 'stage', cmd: 'crack', x: 8.6, y: 10.6 },
    { k: 'sfx', id: 'crack' },
    { k: 'shake', a: 3, s: 0.4 },
    // he tries to hold it together, from one side and then the other
    { k: 'move', id: 'o', x: 7.9, y: 11.3, s: 0.35, wait: true },
    { k: 'say', line: line('orren', N('No. No, not yet. Hold—'), 'worried', N('A younger Orren')), s: 1.8 },
    { k: 'move', id: 'o', x: 9.3, y: 11.6, s: 0.45, wait: true },
    { k: 'stage', cmd: 'crack', x: 8.8, y: 10.9 },
    { k: 'shake', a: 4, s: 0.5 },
    { k: 'move', id: 'o', x: 8.1, y: 11.2, s: 0.35, wait: true },
    { k: 'stage', cmd: 'flash', v: 0xffffff },
    { k: 'zoom', to: 1, s: 0.05 },
    { k: 'remove', id: 'o', s: 0.1 },
    { k: 'remove', id: 'ring', s: 0.1 },
    { k: 'wait', s: 0.6 },
    { k: 'memory', on: false },
    { k: 'follow', s: 0.6 },
    { k: 'talk', id: 'talk:orren.regret' },
    { k: 'bars', on: false },
  ],
};

/** C5: the Archivist's Warning, the first time you walk into the Stacks. */
SCENES['scene:archive.warning'] = {
  id: 'scene:archive.warning',
  effects: [{ meet: 'archivist' }],
  steps: [
    { k: 'bars', on: true },
    { k: 'cam', x: 20, y: 26, s: 0.6 },
    { k: 'zoom', to: 0.85, s: 2.4 },
    { k: 'cam', x: 20, y: 15, s: 3 },
    { k: 'say', line: line('archivist', N('Every page here was a life someone chose to keep.'), 'neutral', N('A voice')), s: 3 },
    { k: 'actor', id: 'a', sprite: 'archivist', x: 20, y: 11.5, s: 2.2, alpha: 0.9 },
    { k: 'zoom', to: 1.15, s: 1.8 },
    { k: 'wait', s: 0.6 },
    { k: 'say', line: line('archivist', N('Go home, Echoborn. Some futures should stay unread.')), s: 3.2 },
    { k: 'remove', id: 'a', s: 1.2 },
    { k: 'zoom', to: 1, s: 1 },
    { k: 'follow', s: 1 },
    { k: 'bars', on: false },
  ],
};

/** C6: the Ninth Echo. A world where the Fracture never happened, for a few seconds. */
SCENES['scene:ninth'] = {
  id: 'scene:ninth',
  effects: [{ discovery: N('The ninth was never lost. It was never allowed to exist.') }],
  steps: [
    { k: 'bars', on: true },
    { k: 'stage', cmd: 'silence' },
    { k: 'cam', x: 54.5, y: 5.2, s: 1 },
    { k: 'sfx', id: 'memory' },
    { k: 'zoom', to: 1.3, s: 2 },
    { k: 'stage', cmd: 'flash', v: 0xffffff, s: 1.2 },
    { k: 'zoom', to: 0.9, s: 0.05 },
    { k: 'stage', cmd: 'grade', v: 1 },
    { k: 'music', track: 'theme' },
    { k: 'cam', x: 22, y: 21, s: 0.05 },
    { k: 'actor', id: 'teo', sprite: 'teo', x: 23.4, y: 22.6, s: 0.4 },
    { k: 'actor', id: 'lyra', sprite: 'lyra', x: 24.6, y: 22.8, s: 0.4, flip: true },
    { k: 'actor', id: 'hale', sprite: 'knight', x: 27.4, y: 23.6, s: 0.4 },
    { k: 'actor', id: 'bram', sprite: 'bram', x: 26.4, y: 24, s: 0.4 },
    { k: 'actor', id: 'k1', sprite: 'keeper', x: 30, y: 20.2, s: 0.4, flip: true },
    { k: 'actor', id: 'v1', sprite: 'villager', x: 20.2, y: 19.4, s: 0.4 },
    { k: 'actor', id: 'v2', sprite: 'scribe', x: 31.2, y: 23.4, s: 0.4, flip: true },
    { k: 'cam', x: 26, y: 21, s: 3.2 },
    { k: 'say', line: line('lyra', N('Teo! You’re late again.'), 'smile'), s: 2.2 },
    { k: 'emote', id: 'teo', icon: '♪' },
    { k: 'stage', cmd: 'heartSing' },
    { k: 'move', id: 'bram', x: 25.4, y: 22.4, s: 1.6 },
    { k: 'move', id: 'hale', x: 26.4, y: 22.8, s: 2 },
    { k: 'wait', s: 2.2 },
    // the keepers' hill, whole: the Archive with readers again
    { k: 'actor', id: 'k2', sprite: 'keeper', x: 35.4, y: 10.6, s: 0.3 },
    { k: 'actor', id: 'k3', sprite: 'keeper', x: 38.6, y: 10.4, s: 0.3, flip: true },
    { k: 'cam', x: 36, y: 11, s: 3.2 },
    { k: 'wait', s: 1.8 },
    // the places you know, whole: the Crossing over a river, Hollowmere with its lanterns lit
    { k: 'stage', cmd: 'vista', v: 10 },
    { k: 'wait', s: 3.4 },
    { k: 'stage', cmd: 'vista', v: 11 },
    { k: 'wait', s: 3.4 },
    { k: 'stage', cmd: 'vistaOff' },
    { k: 'cam', x: 28, y: 19, s: 2.4 },
    { k: 'stage', cmd: 'shatter' },
    { k: 'sfx', id: 'erasure' },
    { k: 'shake', a: 4, s: 0.6 },
    { k: 'remove', id: 'teo', s: 0.2 },
    { k: 'remove', id: 'lyra', s: 0.2 },
    { k: 'remove', id: 'hale', s: 0.2 },
    { k: 'remove', id: 'bram', s: 0.2 },
    { k: 'remove', id: 'k1', s: 0.2 },
    { k: 'remove', id: 'v1', s: 0.2 },
    { k: 'remove', id: 'v2', s: 0.2 },
    { k: 'remove', id: 'k2', s: 0.2 },
    { k: 'remove', id: 'k3', s: 0.2 },
    { k: 'stage', cmd: 'grade', v: 0 },
    { k: 'stage', cmd: 'flash', v: 0xa98cff, s: 0.8 },
    { k: 'cam', x: 54.5, y: 5.2, s: 0.05 },
    { k: 'zoom', to: 1, s: 0.05 },
    { k: 'wait', s: 0.8 },
    { k: 'title', text: N('The ninth was never lost. It was never allowed to exist.'), sub: '', s: 4.4 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

/** C7: A World Remembered. Places you changed, the echoes around you, the camera pulling away. */
SCENES['scene:remembered'] = {
  id: 'scene:remembered',
  steps: [
    { k: 'bars', on: true },
    { k: 'music', track: 'theme' },
    { k: 'stage', cmd: 'heroTo', x: 25, y: 24.4, s: 0.05 },
    { k: 'cam', x: 25, y: 23.6, s: 1.2 },
    { k: 'stage', cmd: 'vista', v: 0 },
    { k: 'wait', s: 2.8 },
    { k: 'stage', cmd: 'vista', v: 1 },
    { k: 'wait', s: 2.8 },
    { k: 'stage', cmd: 'vista', v: 2 },
    { k: 'wait', s: 2.8 },
    { k: 'stage', cmd: 'vistaOff' },
    { k: 'stage', cmd: 'orbitEchoes', v: 1 },
    { k: 'emote', id: 'hero', icon: '♪' },
    { k: 'wait', s: 1.4 },
    { k: 'zoom', to: 0.72, s: 4.6 },
    { k: 'title', text: N('A World Remembered'), sub: N('Chapter One'), s: 3.4 },
    { k: 'stage', cmd: 'orbitEchoes', v: 0 },
    { k: 'zoom', to: 1, s: 1.2 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

// ---- short scenes of the easter eggs and secrets (ambient: the HUD stays)

SCENES['scene:mushrooms'] = {
  id: 'scene:mushrooms',
  ambient: true,
  steps: [
    { k: 'cam', x: 24, y: 34.5, s: 0.8 },
    { k: 'stage', cmd: 'mushDance' },
    { k: 'wait', s: 5.4 },
    { k: 'emote', id: 'hero', icon: '♪' },
    { k: 'wait', s: 0.8 },
    { k: 'follow', s: 0.6 },
  ],
};

SCENES['scene:guardian'] = {
  id: 'scene:guardian',
  ambient: true,
  steps: [
    { k: 'cam', x: 67.5, y: 41.5, s: 0.8 },
    { k: 'stage', cmd: 'sleeperWake' },
    { k: 'wait', s: 1.6 },
    { k: 'emote', id: 'hero', icon: '!' },
    { k: 'wait', s: 2.2 },
    { k: 'shake', a: 3, s: 0.4 },
    { k: 'wait', s: 2.6 },
    { k: 'follow', s: 0.8 },
  ],
};

SCENES['scene:reflection'] = {
  id: 'scene:reflection',
  steps: [
    { k: 'bars', on: true },
    { k: 'cam', x: 4, y: 29.6, s: 0.8 },
    { k: 'zoom', to: 1.35, s: 1 },
    { k: 'stage', cmd: 'reflection', v: 1 },
    { k: 'wait', s: 3.6 },
    { k: 'emote', id: 'hero', icon: '?' },
    { k: 'stage', cmd: 'reflection', v: 0 },
    { k: 'wait', s: 0.8 },
    { k: 'zoom', to: 1, s: 0.8 },
    { k: 'follow', s: 0.6 },
    { k: 'bars', on: false },
  ],
};

SCENES['scene:melody'] = {
  id: 'scene:melody',
  steps: [
    { k: 'bars', on: true },
    { k: 'cam', x: 25, y: 19, s: 1.2 },
    { k: 'stage', cmd: 'heartSing' },
    { k: 'wait', s: 3.6 },
    { k: 'say', line: line('pip', N('It’s singing! I TOLD everyone it could sing!'), 'neutral', N('Pip')), s: 2.6 },
    { k: 'wait', s: 1.6 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

SCENES['scene:seal'] = {
  id: 'scene:seal',
  ambient: true,
  steps: [
    { k: 'cam', x: 48, y: 6, s: 1 },
    { k: 'stage', cmd: 'sealOpen' },
    { k: 'sfx', id: 'stoneSlide' },
    { k: 'wait', s: 2.4 },
    { k: 'follow', s: 0.8 },
  ],
};

SCENES['scene:clock'] = {
  id: 'scene:clock',
  ambient: true,
  steps: [
    { k: 'cam', x: 18, y: 44.5, s: 0.7 },
    { k: 'stage', cmd: 'clockRun' },
    { k: 'wait', s: 2.6 },
    { k: 'sfx', id: 'bell' },
    { k: 'cam', x: 15, y: 45, s: 0.8 },
    { k: 'sfx', id: 'stoneSlide' },
    { k: 'wait', s: 1.2 },
    { k: 'follow', s: 0.6 },
  ],
};

TALKS['talk:orren.regret'] = {
  id: 'talk:orren.regret',
  lines: [
    line('orren', N('So the drawer told you. I drew two rings that night.'), 'worried'),
    line('orren', N('I remember finishing one. The other is on your hand.'), 'worried'),
  ],
};

// ------------------------------------------------------------------ Phase 7: the Chorus and the bells

const CHORUS_SLOTS = chorusSlots();

/** A secret scene: the Chorus Crystal shows its eight voices, and the place where a ninth never stood. */
SCENES['scene:chorus'] = {
  id: 'scene:chorus',
  steps: [
    { k: 'bars', on: true },
    { k: 'stage', cmd: 'heroTo', x: 56.1, y: 17.1, s: 0.5 },
    { k: 'cam', x: 56.2, y: 17, s: 1.2 },
    ...ALL_ECHOES.map((id, i): Step => ({ k: 'actor', id: `voice${i}`, sprite: 'keeper', x: CHORUS_SLOTS[i][0], y: CHORUS_SLOTS[i][1], ghost: true, tint: parseInt(ECHOES[id].color.slice(1), 16), s: 0.6 })),
    { k: 'wait', s: 0.8 },
    { k: 'stage', cmd: 'chorus' },
    { k: 'say', line: line('voice', N('Eight voices, one for every echo.'), 'neutral', N('The crystal')), s: 2.6 },
    { k: 'say', line: line('voice', N('And a place in the circle where nobody was allowed to stand.'), 'neutral', N('The crystal')), s: 3.2 },
    ...ALL_ECHOES.map((_, i): Step => ({ k: 'remove', id: `voice${i}`, s: 0.5 })),
    { k: 'wait', s: 0.4 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

/** A secret scene: both Twin Bells at once, and the whole Refuge turns to listen. */
SCENES['scene:bells'] = {
  id: 'scene:bells',
  steps: [
    { k: 'bars', on: true },
    { k: 'cam', x: 25.3, y: 24, s: 1.1 },
    { k: 'stage', cmd: 'bells' },
    { k: 'wait', s: 1.4 },
    { k: 'say', line: line('pip', N('Both bells at once? Nobody can ring both! You need two people!'), 'neutral', N('Pip')), s: 2.8 },
    { k: 'say', line: line('wren', N('We rang them together the first night, so anyone still out in the dark could find the Heart.'), 'neutral', N('Wren')), s: 3.6 },
    { k: 'say', line: line('wren', N('Twelve years. Nobody has managed it on their own since.'), 'smile', N('Wren')), s: 3 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
};

// ------------------------------------------------------------------ Phase 7: Lyra and Orren notice your discoveries (src/secrets/talks.ts)

TALKS['talk:lyra.sec.letter'] = {
  id: 'talk:lyra.sec.letter',
  lines: [
    line('lyra', N('You found this at the bridge watch? Let me see.'), 'worried'),
    line('lyra', N('“If you’re scared, write my name somewhere. Then I’m with you.”'), 'worried'),
    line('lyra', N('I write one name every morning. Teo. I never knew why I started.'), 'worried'),
    line('lyra', N('Now I do. Can I keep it by the crystal? It should be somewhere it can hear us.'), 'smile'),
  ],
};
TALKS['talk:lyra.sec.ninth'] = {
  id: 'talk:lyra.sec.ninth',
  lines: [
    line('lyra', N('You saw a world where it never broke. I can tell. You keep looking at the square as if something is missing.'), 'worried'),
    line('lyra', N('Don’t tell me if I was in it. Not yet. Let me be brave about it first.'), 'smile'),
  ],
};
TALKS['talk:lyra.sec.chorus'] = {
  id: 'talk:lyra.sec.chorus',
  lines: [
    line('lyra', N('My mother’s notes talk about the Chorus. Eight voices. I thought it was a choir.')),
    line('lyra', N('A crystal that still sings their parts… then they were people, with voices. I’m writing that down.'), 'smile'),
  ],
};
TALKS['talk:lyra.sec.stilled'] = {
  id: 'talk:lyra.sec.stilled',
  lines: [
    line('lyra', N('“Ilo’s spot. No grown-ups.” So you were a child somewhere, once.'), 'smile'),
    line('lyra', N('I’m glad the Grove kept it, even if you can’t remember it. Someone should.'), 'smile'),
  ],
};
TALKS['talk:lyra.sec.lantern'] = {
  id: 'talk:lyra.sec.lantern',
  lines: [
    line('lyra', N('A boy waited in that tree with a lantern? For his mother, on the bridge…'), 'worried'),
    line('lyra', N('Then somebody should keep it lit for him. I can do that.')),
  ],
};
TALKS['talk:lyra.sec.council'] = {
  id: 'talk:lyra.sec.council',
  lines: [
    line('lyra', N('Pip, at a keepers’ council twelve years ago? Pip can’t sit through a meal.'), 'smile'),
    line('lyra', N('Either that crystal is lying, or he’s older than he looks. I’m not asking him.'), 'smile'),
  ],
};
TALKS['talk:orren.sec.chorus'] = {
  id: 'talk:orren.sec.chorus',
  lines: [
    line('orren', N('The Chorus crystals still sing? I tuned those. Eight of them.'), 'worried'),
    line('orren', N('They told me to stop at eight. I never asked why. I should have.'), 'worried'),
  ],
};
TALKS['talk:orren.sec.well'] = {
  id: 'talk:orren.sec.well',
  lines: [
    line('orren', N('The well answered you? I dug the top of it, the first year. The bottom was already there.')),
    line('orren', N('I never went down. Some things you build on without asking what they are.'), 'worried'),
  ],
};
TALKS['talk:orren.sec.letter'] = {
  id: 'talk:orren.sec.letter',
  lines: [
    line('orren', N('Fire that burns backwards. I made the ring that lets you do that, and I still don’t understand half of what it does.')),
    line('orren', N('Whoever wrote that note wanted it read. You saw to it.'), 'smile'),
  ],
};
TALKS['talk:orren.sec.clock'] = {
  id: 'talk:orren.sec.clock',
  lines: [
    line('orren', N('A watch stopped one minute before nine. Every keeper carried one.')),
    line('orren', N('Nine was when the Chorus would sing. Nobody ever told me what the ninth hour was for.'), 'worried'),
  ],
};
TALKS['talk:orren.sec.bells'] = {
  id: 'talk:orren.sec.bells',
  lines: [
    line('orren', N('I heard the bells. Both of them, at once.'), 'smile'),
    line('orren', N('For a moment I thought it was the first night again. It wasn’t. That’s the good part.'), 'smile'),
  ],
};
TALKS['talk:orren.sec.workshop'] = {
  id: 'talk:orren.sec.workshop',
  lines: [
    line('orren', N('A corner of the world nobody finished? Good.'), 'smile'),
    line('orren', N('I like things that are still being made. Most of the best things are.'), 'smile'),
  ],
};

/** Memories and scenes the Memory Archive can play again (anything with a choice stays out). */
export const REPLAYABLE: readonly string[] = [
  'scene:lyra',
  'scene:watcher.gap',
  'scene:ruins',
  'scene:knight',
  'scene:watcher.bridge',
  'scene:archive',
  'scene:end',
  'scene:rain',
  'scene:watcher.returns',
  'scene:regret',
  'scene:archive.warning',
  'scene:ninth',
  'scene:remembered',
  'scene:vista',
  'scene:mushrooms',
  'scene:melody',
  'scene:chorus',
  'scene:bells',
];

/** Where each replayable scene happens (the replay rebuilds that area out of time). */
export const SCENE_AREA: Record<string, 'grove' | 'crossing' | 'refuge' | 'stacks'> = {
  'scene:lyra': 'grove',
  'scene:watcher.gap': 'grove',
  'scene:rootbound': 'grove',
  'scene:rain': 'grove',
  'scene:mushrooms': 'grove',
  'scene:guardian': 'grove',
  'scene:ruins': 'crossing',
  'scene:knight': 'crossing',
  'scene:watcher.bridge': 'crossing',
  'scene:watcher.returns': 'crossing',
  'scene:vista': 'crossing',
  'scene:reflection': 'crossing',
  'scene:clock': 'crossing',
  'scene:chorus': 'crossing',
  'scene:bells': 'refuge',
  'scene:archive': 'stacks',
  'scene:archive.warning': 'stacks',
  'scene:end': 'refuge',
  'scene:regret': 'refuge',
  'scene:ninth': 'refuge',
  'scene:remembered': 'refuge',
  'scene:melody': 'refuge',
  'scene:seal': 'refuge',
  'scene:orren': 'refuge',
  'scene:lyra.refuge': 'refuge',
  'scene:orren.keys': 'refuge',
};

/** Display names for the Archive's replay list. */
export const SCENE_TITLES: Record<string, string> = {
  'scene:lyra': N('A Stranger in the Grove'),
  'scene:watcher.gap': N('Beyond the Gap'),
  'scene:ruins': N('Seven Ways to Fall'),
  'scene:knight': N('Hold the Line'),
  'scene:watcher.bridge': N('Where the Girl Stood'),
  'scene:archive': N('The Archivist'),
  'scene:end': N('The Forgotten Futures'),
  'scene:rain': N('The Memory of Rain'),
  'scene:watcher.returns': N('The Watcher Returns'),
  'scene:regret': N('Orren’s Regret'),
  'scene:archive.warning': N('The Archivist’s Warning'),
  'scene:ninth': N('The Ninth Echo'),
  'scene:remembered': N('A World Remembered'),
  'scene:vista': N('The View from the Broken Bridge'),
  'scene:mushrooms': N('The Dancing Mushrooms'),
  'scene:melody': N('The Heart Sings'),
  'scene:chorus': N('The Eight Voices'),
  'scene:bells': N('Everyone Home'),
};

// ------------------------------------------------------------------ Echo Memories

export interface MemoryDef {
  id: string;
  area: 'grove' | 'crossing' | 'refuge' | 'stacks';
  /** Where the memory glows (tiles). */
  at: [number, number];
  title: string;
  /** Shown in the Journal once recovered. */
  note: string;
  /** Only present once this holds (e.g. after a boss, or a Phase 7 flag). */
  after?: { boss?: string; encounter?: string; flag?: string };
  /** Played by a secret (a lantern, a drawer...), never shown as a crystal. */
  noCrystal?: boolean;
  /** Phase 7 memory found through a secret (the Journal marks it). */
  secret?: boolean;
  /** Plays by itself the first time its condition is met (boss memories). */
  auto?: boolean;
  steps: Step[];
}

export const MEMORIES: MemoryDef[] = [
  {
    id: 'mem:grove.lanterns',
    area: 'grove',
    at: [23, 9],
    title: N('Two Lanterns'),
    note: N('Two people lit the same lanterns every evening, in a village the map doesn’t show.'),
    steps: [
      ghost('a', 'villager', 21, 9.2),
      ghost('b', 'keeper', 25, 9.2, true),
      { k: 'move', id: 'a', x: 22.2, y: 9.2, s: 1.2 },
      { k: 'move', id: 'b', x: 23.8, y: 9.2, s: 1.2, wait: true },
      { k: 'fx', t: 'upgrade', x: 23, y: 8.5 },
      { k: 'say', line: line('voice', N('Same time tomorrow?'), 'neutral', N('A villager')), s: 2.2 },
      { k: 'say', line: line('voice', N('Same time always.'), 'neutral', N('Another villager')), s: 2.4 },
      { k: 'remove', id: 'a', s: 0.8 },
      { k: 'remove', id: 'b', s: 0.8 },
    ],
  },
  {
    id: 'mem:grove.names',
    area: 'grove',
    at: [67, 32],
    title: N('The Tree of Names'),
    note: N('Children played hide-and-seek around the old tree. One of them called your name.'),
    after: { boss: 'rootbound' },
    auto: true,
    steps: [
      ghost('seeker', 'teo', 67, 31),
      ghost('hider', 'child', 70, 34),
      { k: 'say', line: line('voice', N('…eight, nine, ten!'), 'neutral', N('A boy')), s: 1.8 },
      { k: 'move', id: 'seeker', x: 69, y: 33.5, s: 1.1, wait: true },
      { k: 'say', line: line('voice', N('Ilo, I see you!'), 'neutral', N('A boy')), s: 2.2 },
      { k: 'say', line: line('voice', N('Again! Again!'), 'neutral', N('A girl')), s: 1.8 },
      { k: 'remove', id: 'seeker', s: 0.8 },
      { k: 'remove', id: 'hider', s: 0.8 },
    ],
  },
  {
    id: 'mem:crossing.bell',
    area: 'crossing',
    at: [36, 43],
    title: N('The Early Bell'),
    note: N('The Crossing bell rang early on the last day. Then it stopped halfway through a swing.'),
    steps: [
      ghost('m1', 'villager', 34.5, 43),
      ghost('m2', 'smith', 37.5, 43.5, true),
      { k: 'sfx', id: 'bell' },
      { k: 'say', line: line('voice', N('Bell’s early today.'), 'neutral', N('A merchant')), s: 2 },
      { k: 'say', line: line('voice', N('Bells don’t get early. Listen…'), 'neutral', N('A smith')), s: 2.2 },
      { k: 'sfx', id: 'freeze' },
      { k: 'wait', s: 1.4 },
      { k: 'remove', id: 'm1', s: 0.5 },
      { k: 'remove', id: 'm2', s: 0.5 },
    ],
  },
  {
    id: 'mem:crossing.chorus',
    area: 'crossing',
    at: [31, 33],
    title: N('The Chorus'),
    note: N('Two keepers argued about a forging. The Fracture was not an accident.'),
    steps: [
      ghost('k1', 'keeper', 29.5, 33),
      ghost('k2', 'keeper', 32.5, 33, true),
      { k: 'say', line: line('voice', N('If it fails, we lose everything.'), 'neutral', N('A keeper')), s: 2.4 },
      { k: 'say', line: line('voice', N('If we do nothing, we lose the lower city.'), 'neutral', N('Another keeper')), s: 2.6 },
      { k: 'say', line: line('voice', N('Then let the record show that I said no.'), 'neutral', N('A keeper')), s: 2.8 },
      { k: 'remove', id: 'k1', s: 0.8 },
      { k: 'remove', id: 'k2', s: 0.8 },
    ],
  },
  {
    id: 'mem:crossing.bridge',
    area: 'crossing',
    at: [19, 8],
    title: N('Keep It Lit'),
    note: N('A captain held the bridge. A boy gave a little girl his scarf. The girl carried a Resonator.'),
    after: { boss: 'knight' },
    auto: true,
    steps: [
      ghost('hale', 'knight', 19, 5),
      ghost('teo', 'teo', 18, 8),
      ghost('girl', 'child', 20, 8.5),
      { k: 'say', line: line('knight', N('Go! All of you, across!'), 'neutral', N('The Captain')), s: 2.2 },
      { k: 'move', id: 'teo', x: 19.4, y: 8.3, s: 0.8, wait: true },
      { k: 'say', line: line('voice', N('Here. Take it. It’s cold on the other side.'), 'neutral', N('A boy')), s: 2.8 },
      { k: 'say', line: line('knight', N('Keep it lit. Whatever happens, keep it lit.'), 'neutral', N('The Captain')), s: 3 },
      { k: 'move', id: 'girl', x: 19, y: 2.5, s: 1.6 },
      { k: 'remove', id: 'teo', s: 1.2 },
      { k: 'remove', id: 'hale', s: 1.6 },
      { k: 'wait', s: 1 },
      { k: 'remove', id: 'girl', s: 0.6 },
    ],
  },
  {
    id: 'mem:refuge.first',
    area: 'refuge',
    at: [22, 23],
    title: N('The First Night'),
    note: N('Orren lit the Heart on the first night. “If it hums, we stay.”'),
    steps: [
      ghost('o', 'orren', 23.5, 22),
      ghost('v', 'villager', 21, 23.5, true),
      { k: 'fx', t: 'upgrade', x: 25, y: 20 },
      { k: 'say', line: line('orren', N('If it hums, we stay.'), 'neutral', N('A younger Orren')), s: 2.2 },
      { k: 'say', line: line('voice', N('And if it stops?'), 'neutral', N('A survivor')), s: 1.8 },
      { k: 'say', line: line('orren', N('Then we listen harder.'), 'neutral', N('A younger Orren')), s: 2.4 },
      { k: 'remove', id: 'o', s: 0.8 },
      { k: 'remove', id: 'v', s: 0.8 },
    ],
  },  // ---------------------------------------------------------- Phase 7: memories found through secrets
  {
    id: 'mem:grove.waiting',
    area: 'grove',
    at: [13, 29],
    title: N('The Boy in the Tree'),
    note: N('A boy hid inside the great tree and waited for his mother to come home from the bridge watch.'),
    noCrystal: true,
    secret: true,
    steps: [
      ghost('bram', 'bram', 12.2, 29.6),
      { k: 'stage', cmd: 'shaft', x: 13, y: 29, v: 1 },
      { k: 'say', line: line('voice', N('Mum said the bridge watch ends at the ninth bell.'), 'neutral', N('A boy')), s: 2.6 },
      { k: 'say', line: line('voice', N('It’s long past nine.'), 'neutral', N('A boy')), s: 2 },
      { k: 'move', id: 'bram', x: 13.6, y: 29.3, s: 1, wait: true },
      { k: 'fx', t: 'upgrade', x: 14, y: 29 },
      { k: 'say', line: line('voice', N('I’ll leave it here. So you can find the way.'), 'neutral', N('A boy')), s: 2.8 },
      { k: 'remove', id: 'bram', s: 1.2 },
      { k: 'stage', cmd: 'shaft', v: 0 },
    ],
  },
  {
    id: 'mem:grove.camp',
    area: 'grove',
    at: [60, 19],
    title: N('The Explorer'),
    note: N('An explorer kept watch at her camp. A hooded figure crossed the light and waved a moment before she did.'),
    secret: true,
    steps: [
      ghost('ex', 'villager', 59, 20),
      { k: 'say', line: line('voice', N('Day nine. It’s at the edge of the light again.'), 'neutral', N('An explorer')), s: 2.6 },
      ghost('w', 'watcher', 63, 18.5),
      { k: 'wait', s: 0.8 },
      { k: 'pose', id: 'w', frame: 1 },
      { k: 'sfx', id: 'rift' },
      { k: 'wait', s: 0.6 },
      { k: 'emote', id: 'ex', icon: '!' },
      { k: 'say', line: line('voice', N('I raised my hand to wave. It had already waved.'), 'neutral', N('An explorer')), s: 2.8 },
      { k: 'remove', id: 'w', s: 0.6 },
      { k: 'remove', id: 'ex', s: 1 },
    ],
  },
  {
    id: 'mem:crossing.dinner',
    area: 'crossing',
    at: [45.5, 45],
    title: N('The Last Dinner'),
    note: N('A family at dinner. A boy laughed, a cup was set down, the light came in. Then the evening stopped.'),
    noCrystal: true,
    secret: true,
    steps: [
      { k: 'stage', cmd: 'shaft', x: 45.5, y: 44, v: 1 },
      // a warm memory of home: the family glows golden against the violet of the Resonator
      { k: 'actor', id: 'm', sprite: 'scribe', x: 44.6, y: 45.1, ghost: true, s: 0.6, tint: 0xffe2b8 },
      { k: 'actor', id: 'f', sprite: 'smith', x: 46.6, y: 45.2, ghost: true, flip: true, s: 0.6, tint: 0xffe2b8 },
      { k: 'actor', id: 'k', sprite: 'kid', x: 43.4, y: 45.8, ghost: true, s: 0.6, tint: 0xfff0d0 },
      { k: 'wait', s: 0.6 },
      // the boy runs in from the door to his place at the table
      { k: 'move', id: 'k', x: 45.6, y: 44.5, s: 1.3, wait: true },
      { k: 'sfx', id: 'laugh' },
      { k: 'emote', id: 'k', icon: '♪' },
      { k: 'zoom', to: 1.15, s: 2.4 },
      { k: 'move', id: 'm', x: 45, y: 44.9, s: 0.9, wait: true },
      { k: 'wait', s: 0.8 },
      { k: 'move', id: 'f', x: 46.2, y: 45.1, s: 0.6, wait: true },
      { k: 'stage', cmd: 'cupDown' },
      { k: 'sfx', id: 'cup' },
      // the ordinary moment: the light, the quiet, nothing happening
      { k: 'wait', s: 2.2 },
      { k: 'sfx', id: 'laugh' },
      { k: 'emote', id: 'k', icon: '♪' },
      { k: 'wait', s: 1.2 },
      { k: 'sfx', id: 'freeze' },
      { k: 'stage', cmd: 'flash', v: 0xc8b4ff },
      { k: 'shake', a: 2, s: 0.3 },
      { k: 'wait', s: 1.2 },
      { k: 'remove', id: 'm', s: 0.25 },
      { k: 'remove', id: 'f', s: 0.25 },
      { k: 'remove', id: 'k', s: 0.25 },
      { k: 'zoom', to: 1, s: 1.4 },
      // the house goes silent: only the table is left
      { k: 'wait', s: 2.4 },
      { k: 'stage', cmd: 'shaft', v: 0 },
    ],
  },
  {
    id: 'mem:crossing.clock',
    area: 'crossing',
    at: [11.5, 45],
    title: N('The Ninth Hour'),
    note: N('Two keepers set every clock in the Crossing for the hour the Chorus would sing. They counted eight voices.'),
    secret: true,
    steps: [
      ghost('k1', 'keeper', 10.6, 45),
      ghost('k2', 'keeper', 12.6, 45, true),
      { k: 'say', line: line('voice', N('Set every clock by this one. When both hands reach nine, the Chorus sings.'), 'neutral', N('A keeper')), s: 3.2 },
      { k: 'say', line: line('voice', N('Eight voices. Why the ninth hour?'), 'neutral', N('Another keeper')), s: 2.4 },
      { k: 'say', line: line('voice', N('For the voice we agreed not to have.'), 'neutral', N('A keeper')), s: 2.8 },
      { k: 'remove', id: 'k1', s: 0.8 },
      { k: 'remove', id: 'k2', s: 0.8 },
    ],
  },
  {
    id: 'mem:crossing.captain',
    area: 'crossing',
    at: [26, 17],
    title: N('Before the Watch'),
    note: N('Captain Sera Hale left her armour here before her last watch, and asked someone to tell her son she would be late.'),
    noCrystal: true,
    secret: true,
    steps: [
      ghost('hale', 'knight', 25.2, 17.4),
      { k: 'say', line: line('knight', N('Tell Bram I’ll be home after the ninth bell.'), 'neutral', N('The Captain')), s: 2.8 },
      { k: 'move', id: 'hale', x: 25.8, y: 17.2, s: 0.8, wait: true },
      { k: 'say', line: line('knight', N('And tell him to keep the lamp in the window.'), 'neutral', N('The Captain')), s: 2.8 },
      { k: 'move', id: 'hale', x: 24, y: 19.5, s: 1.6 },
      { k: 'remove', id: 'hale', s: 1.4 },
    ],
  },
  {
    id: 'mem:refuge.singer',
    area: 'refuge',
    at: [6, 5],
    title: N('The Ninth Line'),
    note: N('A Chorus singer lived in the empty house. She wrote a ninth line on the score, and they struck it out.'),
    after: { flag: 'house.full' },
    secret: true,
    steps: [
      ghost('s', 'keeper', 5.4, 5.2),
      { k: 'stage', cmd: 'notes', v: 1 },
      { k: 'wait', s: 1.4 },
      { k: 'say', line: line('voice', N('Eight lines on the score, one for each echo. I wrote a ninth, in pencil.'), 'neutral', N('A singer')), s: 3.2 },
      { k: 'say', line: line('voice', N('A ninth would let the world keep both futures. That is why they struck it out.'), 'neutral', N('A singer')), s: 3.6 },
      { k: 'remove', id: 's', s: 1 },
    ],
  },
  {
    id: 'mem:refuge.council',
    area: 'refuge',
    at: [33, 10],
    title: N('The Grand Council'),
    note: N('A very serious council of keepers. Pip was there, twelve years before Pip was born.'),
    secret: true,
    steps: [
      ghost('k1', 'keeper', 31.4, 8.4),
      ghost('k2', 'keeper', 34.6, 8.4, true),
      ghost('k3', 'keeper', 33, 7.6),
      { k: 'say', line: line('voice', N('The council is in session. One matter only: the future of Velmara.'), 'neutral', N('A keeper')), s: 3 },
      ghost('pip', 'kid', 33, 8.9),
      { k: 'wait', s: 0.4 },
      { k: 'emote', id: 'hero', icon: '?' },
      { k: 'say', line: line('pip', N('Is there cake?'), 'neutral', N('A very small keeper')), s: 1.8 },
      { k: 'say', line: line('voice', N('…Who let the child in?'), 'neutral', N('A keeper')), s: 2 },
      { k: 'say', line: line('pip', N('I’m in all of them. Don’t tell.'), 'neutral', N('A very small keeper')), s: 2.2 },
      { k: 'sfx', id: 'pop' },
      { k: 'fx', t: 'spawn', x: 33, y: 8.7 },
      { k: 'remove', id: 'pip', s: 0.1 },
      { k: 'remove', id: 'k1', s: 0.5 },
      { k: 'remove', id: 'k2', s: 0.5 },
      { k: 'remove', id: 'k3', s: 0.5 },
    ],
  },
  {
    id: 'mem:refuge.regret',
    area: 'refuge',
    at: [6, 12],
    title: N('Orren’s Regret'),
    note: N('A younger Orren worked through the night on a great ring. A crystal broke. He tried to stop it.'),
    noCrystal: true,
    secret: true,
    steps: [],
  },
];

export const memoryById = (id: string): MemoryDef | undefined => MEMORIES.find((m) => m.id === id);

// ------------------------------------------------------------------ prologue and ending text

export const PROLOGUE_LINES = {
  last: N('They told us the world broke in a single moment.'),
  fracture: N('But no one remembers what happened before.'),
  forgotten: N('No one… except you.'),
};

export const ENDING = {
  chapter: N('Chapter One'),
  title: N('The Forgotten Futures'),
  entry: N('Ilo — entry two: not yet written.'),
  next: N('The story continues.'),
};
