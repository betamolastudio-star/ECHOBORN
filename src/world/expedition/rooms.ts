/**
 * Hand-made expedition rooms (20×13). The generator picks and combines them with a
 * seed; it never invents geometry. Doors are always the two tiles at columns 9–10 of
 * the top and bottom rows. A test walks every template to check that doors, spawn
 * slots, altars and fragments are reachable (fragments behind gaps need Blink, alcoves
 * need a burst, vaults need the residue puzzle: all marked so the test knows).
 *
 * Abstract tiles, mapped per environment (Verdant Ruins / Shattered Isles):
 *   #  room wall (forest / void)      .  floor            ,  floor variant
 *   o  rock / ruined wall             c  tree / crystal   w  water / void pit
 *   x  fracture gap (Blink)           p  path / bridge    r  flagstones   R pillar
 * Markers:
 *   S  spawn slot      E  elite slot       A  altar (reward / surge)
 *   M  memory fragment H  fragment in a hidden alcove     K  cracked wall
 *   U  residue socket  V  vault gate       Z  exit portal  I  sign   n  arrival
 */
export type RoomKind = 'entry' | 'combat' | 'explore' | 'reward' | 'special' | 'finaleHunt' | 'finaleVault';

export interface RoomTemplate {
  id: string;
  kind: RoomKind;
  rows: string[];
}

export const ROOM_W = 20;
export const ROOM_H = 13;

export const ROOMS: RoomTemplate[] = [
  // ------------------------------------------------------------------ entries
  {
    id: 'entryA',
    kind: 'entry',
    rows: [
      '#########..#########',
      '#,,......pp......,,#',
      '#,.c....pppp....c.,#',
      '#.......pppp.......#',
      '#..o....pppp....o..#',
      '#.......pppp.......#',
      '#...R..pp..pp..R...#',
      '#.......pIpp.......#',
      '#..c....pppp....c..#',
      '#.......pppp.......#',
      '#,......pppp......,#',
      '#,,c.....nn.....c,,#',
      '####################',
    ],
  },
  {
    id: 'entryB',
    kind: 'entry',
    rows: [
      '#########..#########',
      '#ww......pp......ww#',
      '#w...c...pp...c...w#',
      '#........pp........#',
      '#..rrrr..pp..rrrr..#',
      '#..rRRr..pp..rRRr..#',
      '#..rrrr..pp..rrrr..#',
      '#.......Ipp........#',
      '#...,,...pp...,,...#',
      '#..c.....pp.....c..#',
      '#,.......pp.......,#',
      '#,,......nn......,,#',
      '####################',
    ],
  },
  // ------------------------------------------------------------------ combat
  {
    id: 'pillars',
    kind: 'combat',
    rows: [
      '#########..#########',
      '#....S........S....#',
      '#..R....,,,,....R..#',
      '#.......,..,.......#',
      '#.S..o........o..S.#',
      '#........rr........#',
      '#...,...rRRr...,...#',
      '#........rr........#',
      '#.S..o........o..S.#',
      '#.......,..,.......#',
      '#..R....,,,,....R..#',
      '#....S........S....#',
      '#########..#########',
    ],
  },
  {
    id: 'channel',
    kind: 'combat',
    rows: [
      '#########..#########',
      '#..S.....pp.....S..#',
      '#........pp........#',
      '#.c..S...pp...S..c.#',
      '#wwwwwww.pp.wwwwwww#',
      '#wwwwwww.pp.wwwwwww#',
      '#.....S..pp..S.....#',
      '#..o.....pp.....o..#',
      '#wwwww...pp...wwwww#',
      '#.S......pp......S.#',
      '#..,,....pp....,,..#',
      '#.,,.....pp.....,,.#',
      '#########..#########',
    ],
  },
  {
    id: 'bastion',
    kind: 'combat',
    rows: [
      '#########..#########',
      '#.S......pp......S.#',
      '#..oooo..pp..oooo..#',
      '#..o.S...pp...S.o..#',
      '#..o.....pp.....o..#',
      '#.......,pp,.......#',
      '#.S..c...pp...c..S.#',
      '#.......,pp,.......#',
      '#..o.....pp.....o..#',
      '#..o.S...pp...S.o..#',
      '#..oooo..pp..oooo..#',
      '#.S..............S.#',
      '#########..#########',
    ],
  },
  {
    id: 'thicket',
    kind: 'combat',
    rows: [
      '#########..#########',
      '#..c...S....S...c..#',
      '#.,,..........,,...#',
      '#.S...c..,,..c...S.#',
      '#.....,......,.....#',
      '#..c....S..S....c..#',
      '#.........R........#',
      '#..c....S..S....c..#',
      '#.....,......,.....#',
      '#.S...c..,,..c...S.#',
      '#.,,..........,,...#',
      '#..c............c..#',
      '#########..#########',
    ],
  },
  {
    id: 'rifts',
    kind: 'combat',
    rows: [
      '#########..#########',
      '#.S......pp......S.#',
      '#........pp........#',
      '#..xxx...pp...xxx..#',
      '#........pp........#',
      '#.S...o..pp..o...S.#',
      '#........pp........#',
      '#...xx...pp...xx...#',
      '#.S......pp......S.#',
      '#........pp........#',
      '#..xxx...pp...xxx..#',
      '#........pp........#',
      '#########..#########',
    ],
  },
  // ------------------------------------------------------------------ exploration (Lost Memories)
  {
    id: 'archiveRuin',
    kind: 'explore',
    rows: [
      '#########..#########',
      '#.......,pp,.....S.#',
      '#..xxxx..pp........#',
      '#..xMMx..pp..ooooo.#',
      '#..x..x..pp..oH..o.#',
      '#..xxxx..pp..ooKoo.#',
      '#........pp........#',
      '#.S......pp....c...#',
      '#...U....pp....U...#',
      '#ooooo...pp........#',
      '#oM..V...pp.....S..#',
      '#ooooo...pp.......,#',
      '#########..#########',
    ],
  },
  {
    id: 'sunkenHall',
    kind: 'explore',
    rows: [
      '#########..#########',
      '#ww..S...pp...ooooo#',
      '#w.......pp...oH..o#',
      '#....c...pp...ooK.o#',
      '#wwww....pp.......o#',
      '#wMxx....pp....R...#',
      '#wwww....pp........#',
      '#........pp..xxxxx.#',
      '#..R.....pp..x.M.x.#',
      '#........pp..xxxxx.#',
      '#.S..c...pp........#',
      '#........pp.....S..#',
      '#########..#########',
    ],
  },
  {
    id: 'cloister',
    kind: 'explore',
    rows: [
      '#########..#########',
      '#.S......pp........#',
      '#.rrrrrr.pp.rrrrrr.#',
      '#.rR..Rr.pp.rR..Rr.#',
      '#.r.U..r.pp.r..U.r.#',
      '#.rR..Rr.pp.rR..Rr.#',
      '#.rrrrrr.pp.rrrrrr.#',
      '#........pp........#',
      '#ooooo...pp...ooooo#',
      '#oM..V...pp...oH..o#',
      '#ooooo...pp...ooKoo#',
      '#.....S..pp..S.....#',
      '#########..#########',
    ],
  },
  // ------------------------------------------------------------------ rewards
  {
    id: 'spring',
    kind: 'reward',
    rows: [
      '#########..#########',
      '#,,......pp......,,#',
      '#,..c....pp....c..,#',
      '#........pp........#',
      '#....rrrrrrrrrr....#',
      '#....r..w..w..r....#',
      '#..c.r...A....r.c..#',
      '#....r..w..w..r....#',
      '#....rrrrrrrrrr....#',
      '#........pp........#',
      '#,..c....pp....c..,#',
      '#,,......pp......,,#',
      '#########..#########',
    ],
  },
  {
    id: 'reliquary',
    kind: 'reward',
    rows: [
      '#########..#########',
      '#ww......pp......ww#',
      '#w..R....pp....R..w#',
      '#........pp........#',
      '#...c..rrrrrr..c...#',
      '#......r....r......#',
      '#..R...r.A..r...R..#',
      '#......r....r......#',
      '#...c..rr..rr..c...#',
      '#........pp........#',
      '#w..R....pp....R..w#',
      '#ww......pp......ww#',
      '#########..#########',
    ],
  },
  // ------------------------------------------------------------------ specials
  {
    id: 'ring',
    kind: 'special',
    rows: [
      '#########..#########',
      '#..c.....pp.....c..#',
      '#....R...pp...R....#',
      '#..S..........S....#',
      '#.R....rrrrrr....R.#',
      '#......r....r......#',
      '#..S...r.E..r...S..#',
      '#......r....r......#',
      '#.R....rrrrrr....R.#',
      '#..S..........S....#',
      '#....R...pp...R....#',
      '#..c.....pp.....c..#',
      '#########..#########',
    ],
  },
  {
    id: 'altarHall',
    kind: 'special',
    rows: [
      '#########..#########',
      '#.S......pp......S.#',
      '#..o.....pp.....o..#',
      '#........pp........#',
      '#...R..rrrrrr..R...#',
      '#......r....r......#',
      '#.S....r.AE.r....S.#',
      '#......r....r......#',
      '#...R..rrrrrr..R...#',
      '#........pp........#',
      '#..o.....pp.....o..#',
      '#.S......pp......S.#',
      '#########..#########',
    ],
  },
  // ------------------------------------------------------------------ finales
  {
    id: 'heartArena',
    kind: 'finaleHunt',
    rows: [
      '#########ZZ#########',
      '#..c....rrrr....c..#',
      '#.S..R..r..r..R..S.#',
      '#.......r..r.......#',
      '#..S...........S...#',
      '#.R.....rrrr.....R.#',
      '#.......rEEr.......#',
      '#.R.....rrrr.....R.#',
      '#..S...........S...#',
      '#.......,..,.......#',
      '#.S..R........R..S.#',
      '#..c.....pp.....c..#',
      '#########..#########',
    ],
  },
  {
    id: 'vault',
    kind: 'finaleVault',
    rows: [
      '#########ZZ#########',
      '#ooooooo.rr.ooooooo#',
      '#o.....o.rr.o.....o#',
      '#o.M...oVVVVo...M.o#',
      '#o.....o....o.....o#',
      '#oooo.oo....oo.oooo#',
      '#..S.....E.......S.#',
      '#...U..........U...#',
      '#.S......rr......S.#',
      '#..R.....rr.....R..#',
      '#..c.....rr.....c..#',
      '#.,......pp......,.#',
      '#########..#########',
    ],
  },
];

export const roomsOf = (kind: RoomKind): RoomTemplate[] => ROOMS.filter((r) => r.kind === kind);
