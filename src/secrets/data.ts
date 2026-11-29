/**
 * Phase 7, "Secrets of the Fracture": every secret, easter egg, mystery chain and Lost Relic
 * as data. Positions live in src/secrets/layout.ts, behaviour in src/secrets/engine.ts.
 * Strings are English sources marked with N() (the Italian lives in src/i18n/it.ts).
 * Apostrophes are typographic (’) so every line stays a plain single-quoted literal.
 */
import { N } from '../i18n/mark.ts';

export type SecretArea = 'grove' | 'crossing' | 'refuge';
/** secret: environmental discovery; egg: easter egg; mystery: the multi-area finale of a chain. */
export type SecretCat = 'secret' | 'egg' | 'mystery';

export interface SecretDef {
  id: string;
  area: SecretArea;
  cat: SecretCat;
  /** 1 small discovery, 2 clever (observation or a creative Echo), 3 deep (links several places). */
  tier: 1 | 2 | 3;
  name: string;
  /** Shown in the Archive once found. */
  note: string;
  /** A gradual hint shown in the Archive while the secret is still missing (after `hintAfter` secrets found). */
  hint: string;
  hintAfter: number;
  /** Echoes the solution needs (for the docs, the Archive and the tests). */
  needs: string[];
}

export const SECRETS: SecretDef[] = [
  // ------------------------------------------------------------ Whispering Grove
  {
    id: 'sec:grove.roots',
    area: 'grove',
    cat: 'secret',
    tier: 1,
    name: N('The Dry Roots'),
    note: N('Dead roots hid a hollow south of the clearing where you woke. A child drew there once.'),
    hint: N('Something dry grows across a gap near the place you woke up. Fire clears dry things.'),
    hintAfter: 0,
    needs: ['ember'],
  },
  {
    id: 'sec:grove.hollowtree',
    area: 'grove',
    cat: 'secret',
    tier: 2,
    name: N('The Hollow Tree'),
    note: N('A child waited inside the great tree for someone who never came back. The lantern he left still remembers him.'),
    hint: N('The biggest tree in the Grove stands right above where you woke. Look at its roots.'),
    hintAfter: 1,
    needs: ['ember'],
  },
  {
    id: 'sec:grove.wisp',
    area: 'grove',
    cat: 'secret',
    tier: 1,
    name: N('The Following Wisp'),
    note: N('A small light led you to a glade the Grove keeps for itself. It waits in a different place each time.'),
    hint: N('A shy light sometimes waits at the edge of a clearing. Follow it, and don’t swing at it.'),
    hintAfter: 0,
    needs: [],
  },
  {
    id: 'sec:grove.camp',
    area: 'grove',
    cat: 'secret',
    tier: 1,
    name: N('The Forgotten Camp'),
    note: N('An explorer camped east of the hollow and watched something in the trees that moved before she did.'),
    hint: N('Past the hollow, the forest thins toward the east. Someone used to sleep there.'),
    hintAfter: 1,
    needs: [],
  },
  {
    id: 'sec:grove.stones',
    area: 'grove',
    cat: 'secret',
    tier: 2,
    name: N('The Three Stones'),
    note: N('Seen from the watching stone, three carvings draw one star. Touched in the order they are drawn, they open a cell with an unfinished symbol.'),
    hint: N('West of the twin plates, three standing stones keep a shape you can only see from one place.'),
    hintAfter: 2,
    needs: [],
  },
  {
    id: 'sec:grove.pond',
    area: 'grove',
    cat: 'secret',
    tier: 2,
    name: N('The Silent Pond'),
    note: N('The pond remembers a bridge. Chained while it remembered, the bridge stayed.'),
    hint: N('West of the quiet pool lies a stiller pond. Watch its surface: it shows what isn’t there. Something that holds things still could keep it.'),
    hintAfter: 3,
    needs: ['anchor'],
  },
  {
    id: 'sec:grove.stilled',
    area: 'grove',
    cat: 'secret',
    tier: 1,
    name: N('The Stilled Stones'),
    note: N('Stones hung trembling over the little pond until the Sentinel fell. Settled, they lead to a hiding place a child once called their own.'),
    hint: N('Over the little pond by the waking clearing, stones hang and tremble. They might settle when the Grove does.'),
    hintAfter: 1,
    needs: [],
  },
  // ------------------------------------------------------------ Shattered Crossing
  {
    id: 'sec:crossing.dinner',
    area: 'crossing',
    cat: 'secret',
    tier: 1,
    name: N('The Frozen Dinner'),
    note: N('A family’s table hangs in the instant the Fracture stopped it. The cup is still warm in the memory.'),
    hint: N('East of the arrival plaza a ruined house still has its table set.'),
    hintAfter: 0,
    needs: [],
  },
  {
    id: 'sec:crossing.armor',
    area: 'crossing',
    cat: 'secret',
    tier: 3,
    name: N('The Empty Armour'),
    note: N('An empty suit of armour in the Sentinel Court wears the Captain’s crest. She left it there before her last watch.'),
    hint: N('Something in the Sentinel Court means nothing until you have seen the bridge remember.'),
    hintAfter: 2,
    needs: [],
  },
  {
    id: 'sec:crossing.clock',
    area: 'crossing',
    cat: 'secret',
    tier: 2,
    name: N('The Clock That Never Moves'),
    note: N('Every clock in the Crossing shows a different hour. One stopped a minute before nine, until its gears were sent back.'),
    hint: N('West of the arrival plaza a clock face never moves. Its gears might remember how, if something sent them back.'),
    hintAfter: 2,
    needs: ['recall'],
  },
  {
    id: 'sec:crossing.orbit',
    area: 'crossing',
    cat: 'secret',
    tier: 2,
    name: N('The Four Lamps'),
    note: N('Four crystal lamps ring a broken statue. A single turning light lit them all, and the statue opened its hand.'),
    hint: N('In the moth ruins, four crystals ring a statue. A tablet speaks of a dancer who turned.'),
    hintAfter: 3,
    needs: ['orbit'],
  },
  {
    id: 'sec:crossing.braziers',
    area: 'crossing',
    cat: 'secret',
    tier: 2,
    name: N('The Bell-Ringer’s Fires'),
    note: N('Three braziers on the north-east ledge burn in the order their marks count. The bell-ringer kept his tools behind them.'),
    hint: N('On the ledge where the fallen bridge lands, three braziers wait. Count the marks at their feet.'),
    hintAfter: 3,
    needs: ['ember'],
  },
  {
    id: 'sec:crossing.bridge',
    area: 'crossing',
    cat: 'secret',
    tier: 2,
    name: N('The Broken Bridge'),
    note: N('A broken bridge has a second path through time. Called back and held, it leads to the best view of the ruins.'),
    hint: N('South of the star chart a bridge ends in the void. What returns does not stay; what is held stays.'),
    hintAfter: 2,
    needs: ['recall', 'anchor'],
  },
  {
    id: 'sec:crossing.letter',
    area: 'crossing',
    cat: 'secret',
    tier: 3,
    name: N('The Unburnt Letter'),
    note: N('A note for the bridge watch’s families burned in the Fracture. Fire forged to run backwards gave it back, every word.'),
    hint: N('Ash by the bridge watch remembers being paper. A fire that turns back on itself might remind it.'),
    hintAfter: 4,
    needs: ['ember', 'recall'],
  },
  {
    id: 'sec:crossing.chorus',
    area: 'crossing',
    cat: 'secret',
    tier: 2,
    name: N('The Chorus Crystal'),
    note: N('A crystal on the Warden’s island answers every echo with the voice it had in the Chorus. Carrying a double, it sang a duet with itself.'),
    hint: N('A crystal past the drifting span sings back the echo you carry. One voice could sing a duet on its own.'),
    hintAfter: 3,
    needs: ['mirror'],
  },
  // ------------------------------------------------------------ Hollow Refuge
  {
    id: 'sec:refuge.islet',
    area: 'refuge',
    cat: 'secret',
    tier: 2,
    name: N('The Islet'),
    note: N('The Fracture thinned the pond water around a tiny islet. Someone hid a toy there, where only a jump through time reaches.'),
    hint: N('The Refuge pond shimmers violet in one place. Thin places can be crossed.'),
    hintAfter: 2,
    needs: ['blink'],
  },
  {
    id: 'sec:refuge.drawer',
    area: 'refuge',
    cat: 'secret',
    tier: 3,
    name: N('Orren’s Locked Drawer'),
    note: N('Orren kept an unfinished Resonator plan in a locked drawer. It was drawn for a child’s hand.'),
    hint: N('Orren’s desk has a drawer he won’t open. He might, once he has told you the truth.'),
    hintAfter: 1,
    needs: [],
  },
  {
    id: 'sec:refuge.house',
    area: 'refuge',
    cat: 'secret',
    tier: 3,
    name: N('The Empty House'),
    note: N('The house in the north-west corner fills with what you remember. When it was full, it remembered a singer.'),
    hint: N('The empty house in the north-west corner changes when you recover Echo Memories.'),
    hintAfter: 0,
    needs: [],
  },
  {
    id: 'sec:refuge.bells',
    area: 'refuge',
    cat: 'secret',
    tier: 2,
    name: N('The Twin Bells'),
    note: N('Two old bells south of the Heart called everyone home on the first night. It took two people to ring them. You were two.'),
    hint: N('The two bells south of the Heart were always rung together. One person can’t, unless one person can be two.'),
    hintAfter: 2,
    needs: ['mirror'],
  },
  {
    id: 'sec:refuge.well',
    area: 'refuge',
    cat: 'secret',
    tier: 2,
    name: N('The Well That Answers'),
    note: N('The Refuge well was dug into something older. A knock woke what sleeps at the bottom, and it answered with the note of the sealed door.'),
    hint: N('The well by the plaza is older than the Refuge. Something at the bottom might answer a good knock.'),
    hintAfter: 2,
    needs: ['pulse'],
  },
  // ------------------------------------------------------------ easter eggs
  {
    id: 'egg:mushrooms',
    area: 'grove',
    cat: 'egg',
    tier: 2,
    name: N('The Dancing Mushrooms'),
    note: N('Five mushrooms south of the meadow dance if you wake them shortest first. They have rhythm. Nobody knows where they got it.'),
    hint: N('A stump south of the meadow is carved with five bars, short to tall. Something there likes a push.'),
    hintAfter: 2,
    needs: ['pulse'],
  },
  {
    id: 'egg:guardian',
    area: 'grove',
    cat: 'egg',
    tier: 1,
    name: N('The Sleeping Guardian'),
    note: N('Behind the Rootwood a very large, very small creature sleeps. It does not like chimes, bells or acorns. Mostly acorns.'),
    hint: N('Something snores behind the Rootwood. Three things nearby make noise.'),
    hintAfter: 1,
    needs: [],
  },
  {
    id: 'egg:workshop',
    area: 'grove',
    cat: 'egg',
    tier: 3,
    name: N('The Unfinished Corner'),
    note: N('Past a path that leads nowhere, the forest was never finished. Behind it, someone was still building the world.'),
    hint: N('A path east of the shrine leads nowhere. Some of its forest flickers, like it isn’t done yet.'),
    hintAfter: 6,
    needs: ['blink'],
  },
  {
    id: 'egg:reflection',
    area: 'crossing',
    cat: 'egg',
    tier: 2,
    name: N('The Impossible Reflection'),
    note: N('A mirror in the hidden garden shows you as you might have been. Your reflection moved first.'),
    hint: N('The garden behind the root door keeps a mirror. Stand in front of it a while.'),
    hintAfter: 3,
    needs: ['thorn'],
  },
  {
    id: 'egg:council',
    area: 'refuge',
    cat: 'egg',
    tier: 1,
    name: N('The Wrong Memory'),
    note: N('A grave council of keepers, twelve years ago. Pip was there. Pip was not born yet.'),
    hint: N('A crystal beside the Archive replays a very important meeting. Watch closely.'),
    hintAfter: 1,
    needs: [],
  },
  {
    id: 'egg:melody',
    area: 'refuge',
    cat: 'egg',
    tier: 3,
    name: N('The Secret Melody'),
    note: N('Four singing crystals in three places hold the notes of one melody. Played at the silent organ, the Heart sang it back.'),
    hint: N('Singing crystals hide in the Grove and the Crossing. Each shows how high it sings. The silent organ by the well has a score.'),
    hintAfter: 4,
    needs: [],
  },
  // ------------------------------------------------------------ the great mystery
  {
    id: 'myst:ninth',
    area: 'refuge',
    cat: 'mystery',
    tier: 3,
    name: N('The Ninth Echo'),
    note: N('There were nine voices in the Chorus score. The ninth was never lost. It was never allowed to exist.'),
    hint: N('Old records count eight echoes, but some symbols leave room for a ninth. Look for it in all three places.'),
    hintAfter: 5,
    needs: [],
  },
];

export const secretById = (id: string): SecretDef | undefined => SECRETS.find((s) => s.id === id);

// ------------------------------------------------------------------ Lost Relics

export interface RelicDef {
  id: string;
  area: SecretArea;
  name: string;
  /** One line: what it is. */
  desc: string;
  /** Where it was found (shown once collected). */
  origin: string;
  /** The small story it carries. */
  story: string;
  /** Narrative link (a person, a memory, a mystery). */
  link: string;
  /** Gradual hint for a missing relic (after `hintAfter` relics are in the collection). */
  hint: string;
  hintAfter: number;
  /** The one artefact of the Ninth Echo: shown apart from the collection count. */
  unique?: boolean;
}

export const RELICS: RelicDef[] = [
  {
    id: 'relic:toy.lantern',
    area: 'grove',
    name: N('Carved Toy Lantern'),
    desc: N('A wooden lantern small enough for a child’s fist. The wick was never lit.'),
    origin: N('Inside the Hollow Tree, Whispering Grove'),
    story: N('A boy called Bram left it in the tree so someone could find their way home after the ninth bell.'),
    link: N('The Captain’s family'),
    hint: N('A child hid something where the Grove’s biggest tree is hollow.'),
    hintAfter: 0,
  },
  {
    id: 'relic:glass.bell',
    area: 'grove',
    name: N('Little Glass Bell'),
    desc: N('It rings without being touched, very softly, when someone is lost nearby.'),
    origin: N('The Wisp Glade, Whispering Grove'),
    story: N('The glade’s wisps gather around it. Maybe they think it is one of them.'),
    link: N('The Following Wisp'),
    hint: N('A light that waits at the edge of clearings knows where something rings.'),
    hintAfter: 1,
  },
  {
    id: 'relic:compass',
    area: 'grove',
    name: N('Explorer’s Compass'),
    desc: N('The needle points at whoever is watching you, not north.'),
    origin: N('The Forgotten Camp, Whispering Grove'),
    story: N('Its owner wrote that it started spinning the night a hooded figure crossed her camp.'),
    link: N('The Watcher'),
    hint: N('Someone camped east of the hollow and left in a hurry.'),
    hintAfter: 1,
  },
  {
    id: 'relic:nine.coin',
    area: 'grove',
    name: N('Nine-Notched Coin'),
    desc: N('A coin from no city anyone remembers. Nine notches; one filed smooth.'),
    origin: N('The cell behind the Three Stones, Whispering Grove'),
    story: N('Velmara’s keepers paid their singers in coins like this. Eight notches was the usual count.'),
    link: N('The Ninth Echo'),
    hint: N('Three stones in the north of the Grove guard a cell.'),
    hintAfter: 2,
  },
  {
    id: 'relic:moon.ring',
    area: 'grove',
    name: N('Crystal Ring'),
    desc: N('A ring of clear crystal. Through it, the pond shows the bridge again.'),
    origin: N('The grotto beyond the Silent Pond, Whispering Grove'),
    story: N('It belonged to whoever built the bridge the pond remembers. They waited for someone on the far bank.'),
    link: N('Hollowmere, the village that never was'),
    hint: N('A grotto waits across a pond that remembers a bridge.'),
    hintAfter: 3,
  },
  {
    id: 'relic:chipped.cup',
    area: 'crossing',
    name: N('Chipped Cup'),
    desc: N('Blue glaze, one chip on the rim, a tea ring that never dried.'),
    origin: N('The Frozen Dinner, Shattered Crossing'),
    story: N('It was set down on the table one second before the Fracture. It has been about to be lifted ever since.'),
    link: N('The family at the table'),
    hint: N('A table in the Crossing is still set for dinner.'),
    hintAfter: 0,
  },
  {
    id: 'relic:pocket.watch',
    area: 'crossing',
    name: N('Stopped Pocket Watch'),
    desc: N('Both hands rest one minute before nine. Wind it, and it waits a little longer.'),
    origin: N('The clock room, Shattered Crossing'),
    story: N('A keeper set every clock in the Crossing by this watch. The ninth hour was when the Chorus would sing.'),
    link: N('The Ninth Echo'),
    hint: N('A clock in the Crossing never moves. Its room is shut.'),
    hintAfter: 2,
  },
  {
    id: 'relic:bridge.whistle',
    area: 'crossing',
    name: N('Bridge Whistle'),
    desc: N('A brass watch whistle. Three short notes meant “all across”.'),
    origin: N('The Empty Armour, Shattered Crossing'),
    story: N('Captain Sera Hale never blew the last three notes. She was still on the bridge.'),
    link: N('Captain Sera Hale'),
    hint: N('An empty suit of armour in the Crossing has something in its gauntlet.'),
    hintAfter: 3,
  },
  {
    id: 'relic:torn.photo',
    area: 'crossing',
    name: N('Half a Photograph'),
    desc: N('A light-print of seven bridges and a crowd. Torn down the middle.'),
    origin: N('The statue of the Four Lamps, Shattered Crossing'),
    story: N('On the back: “The day they opened the seventh bridge. Keep your half, I’ll keep mine.”'),
    link: N('Velmara before the Fracture'),
    hint: N('A statue in the moth ruins is holding something in a closed hand.'),
    hintAfter: 3,
  },
  {
    id: 'relic:figurine',
    area: 'refuge',
    name: N('Little Knight Figurine'),
    desc: N('A carved knight with a lantern instead of a sword.'),
    origin: N('The pond islet, Hollow Refuge'),
    story: N('Pip swears it isn’t his. The paint on the lantern is the same blue as the Captain’s crest.'),
    link: N('Captain Sera Hale'),
    hint: N('Something small sits on the Refuge pond, where the water shimmers violet.'),
    hintAfter: 2,
  },
  {
    id: 'relic:unsent.letter',
    area: 'refuge',
    name: N('Unsent Letter'),
    desc: N('Folded twice, addressed to “Sera, at the bridge”. Never delivered.'),
    origin: N('The Empty House, Hollow Refuge'),
    story: N('“Bram has hidden his lantern somewhere and won’t say where. Come home after the ninth bell. — M.”'),
    link: N('The Captain’s family'),
    hint: N('The empty house keeps a letter for when it remembers enough.'),
    hintAfter: 4,
  },
  {
    id: 'relic:blueprint',
    area: 'refuge',
    name: N('Unfinished Blueprint'),
    desc: N('A Resonator plan in Orren’s hand, sized for a child’s finger. The core is left blank.'),
    origin: N('Orren’s drawer, Hollow Refuge'),
    story: N('He drew two rings that night. He remembers finishing only one.'),
    link: N('Orren, and the ring you wear'),
    hint: N('Orren keeps a drawer locked at the Forge.'),
    hintAfter: 2,
  },
  {
    id: 'relic:ninth.chord',
    area: 'refuge',
    unique: true,
    name: N('The Ninth Chord'),
    desc: N('A shard from an ancient Resonator. It hums a note no echo has ever made.'),
    origin: N('The Forgotten Chamber, Hollow Refuge'),
    story: N('For a moment it showed a world where the Fracture never happened. Then it went quiet, as if someone had told it to.'),
    link: N('The Ninth Echo'),
    hint: N('A sealed door in the Refuge has nine sockets.'),
    hintAfter: 9,
  },
];

export const relicById = (id: string): RelicDef | undefined => RELICS.find((r) => r.id === id);
/** The collection proper (the unique Ninth Chord is shown apart). */
export const COLLECTION = RELICS.filter((r) => !r.unique);

// ------------------------------------------------------------------ mystery chains

export interface ChainDef {
  id: string;
  name: string;
  /** One step per area: a secret id or a flag ("flag:...") that must hold. */
  steps: { area: SecretArea; need: string; label: string }[];
  /** What finishing it says (Archive). */
  done: string;
}

export const CHAINS: ChainDef[] = [
  {
    id: 'chain:ninth',
    name: N('The Ninth Echo'),
    steps: [
      { area: 'grove', need: 'flag:clue.symbol', label: N('An unfinished symbol in the Grove') },
      { area: 'crossing', need: 'flag:clue.score', label: N('A score with a line scraped away') },
      { area: 'refuge', need: 'flag:clue.singer', label: N('A memory hidden in the Refuge') },
    ],
    done: N('The ninth socket of the sealed door is lit.'),
  },
  {
    id: 'chain:watcher',
    name: N('The One Who Watches'),
    steps: [
      { area: 'grove', need: 'mem:grove.camp', label: N('What the explorer saw') },
      { area: 'crossing', need: 'scene:watcher.returns', label: N('A figure on a distant bridge') },
      { area: 'crossing', need: 'egg:reflection', label: N('A reflection that moved first') },
    ],
    done: N('Whoever the Watcher is, it moves the way you do.'),
  },
  {
    id: 'chain:lit',
    name: N('Keep It Lit'),
    steps: [
      { area: 'grove', need: 'relic:toy.lantern', label: N('A boy’s lantern in a hollow tree') },
      { area: 'crossing', need: 'relic:bridge.whistle', label: N('The Captain’s whistle') },
      { area: 'refuge', need: 'relic:unsent.letter', label: N('A letter never delivered') },
    ],
    done: N('Sera Hale had a son called Bram. A lantern now burns for both of them in the Refuge.'),
  },
];
