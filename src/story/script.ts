/**
 * Chapter One, "The Forgotten Futures": every conversation, Echo Memory and story scene as
 * data. The canon lives in docs/STORY_BIBLE.md; ids and triggers in docs/NARRATIVE_FLOW.md.
 *
 * Strings are English sources marked with N() (the Italian lives in src/i18n/it.ts).
 * Apostrophes are typographic (’) so every line stays a plain single-quoted literal.
 */
import { N } from '../i18n/mark.ts';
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
export type ActorSprite = 'lyra' | 'orren' | 'watcher' | 'knight' | 'child' | 'teo' | 'keeper' | 'villager' | 'smith';

export type Step =
  | { k: 'wait'; s: number }
  | { k: 'cam'; x: number; y: number; s: number }
  | { k: 'follow'; s: number }
  | { k: 'fade'; to: number; s: number }
  | { k: 'memory'; on: boolean }
  | { k: 'bars'; on: boolean }
  | { k: 'actor'; id: string; sprite: ActorSprite; x: number; y: number; ghost?: boolean; flip?: boolean; s?: number }
  | { k: 'move'; id: string; x: number; y: number; s: number; wait?: boolean }
  | { k: 'pose'; id: string; frame: 0 | 1 | 2 }
  | { k: 'remove'; id: string; s?: number }
  | { k: 'say'; line: Line; s?: number }
  | { k: 'talk'; id: string }
  | { k: 'sfx'; id: string }
  | { k: 'music'; track: string }
  | { k: 'fx'; t: 'rift' | 'upgrade' | 'spawn' | 'blink'; x: number; y: number }
  | { k: 'shake'; a: number; s: number }
  | { k: 'title'; text: string; sub?: string; s: number };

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
    { k: 'actor', id: 'w', sprite: 'watcher', x: 33, y: 15, s: 1 },
    { k: 'cam', x: 31.5, y: 16.5, s: 1.6 },
    { k: 'wait', s: 1.4 },
    { k: 'remove', id: 'w', s: 1.2 },
    { k: 'wait', s: 0.6 },
    { k: 'title', text: N('Ilo — entry two: not yet written.'), sub: N('The Archive'), s: 3.4 },
    { k: 'title', text: N('The story continues.'), sub: '', s: 2.4 },
    { k: 'follow', s: 0.8 },
    { k: 'bars', on: false },
  ],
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
  /** Only present once this holds (e.g. after a boss). */
  after?: { boss?: string; encounter?: string };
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
