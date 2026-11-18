/** ECHOBORN master palette. Every sprite and tile pulls from here. */
export const PAL = {
  outline: 0x1d1a2b,
  ink: 0x1a2a35,

  // grass
  grass: 0x5aa85a,
  grassLight: 0x78c066,
  grassDark: 0x3f8a4c,
  grassDeep: 0x2f6f45,
  grassTip: 0xa8dc7c,
  forestFloor: 0x274f3a,

  // flowers
  flowerCream: 0xf6ecc0,
  flowerPink: 0xf39bbb,
  flowerBlue: 0x9fd0ff,
  flowerHeart: 0xf2c14e,

  // dirt path
  dirt: 0xc8a46c,
  dirtDark: 0xa98552,
  dirtLight: 0xdcc08c,
  pebble: 0x8e7048,

  // ruins
  stone: 0x9ba4a6,
  stoneDark: 0x737d84,
  stoneLight: 0xc0c7c6,
  stoneDeep: 0x56606a,
  moss: 0x6a9c58,

  // water
  water: 0x3b8cc2,
  waterDeep: 0x2a6b9e,
  waterLight: 0x67b9e0,
  waterShine: 0xc8f2fb,
  foam: 0xe8fbff,

  // rocks / cliffs
  rockTop: 0x9a917f,
  rockLight: 0xb9b19c,
  rockFront: 0x6f675a,
  rockDark: 0x4b453d,

  // trees
  trunk: 0x6e4b33,
  trunkDark: 0x4a3223,
  leafDeep: 0x24573d,
  leafDark: 0x2f6b47,
  leaf: 0x3f8a52,
  leafLight: 0x5aa860,
  leafShine: 0x8fd070,
  forestDeep: 0x1b4232,
  forestDark: 0x23533c,
  forest: 0x2e6646,
  forestLight: 0x3e7d50,

  // fracture
  riftVoid: 0x23173f,
  riftDeep: 0x3b2670,
  rift: 0x7a52d6,
  riftLight: 0xa98cff,
  riftGlow: 0xe6dcff,

  // echoes (match UI tokens)
  ember: 0xf2a65a,
  emberHot: 0xffd36e,
  emberDeep: 0xd0603a,
  blink: 0x7fd8ff,
  pulse: 0x63d2c0,
  mirror: 0xc7a4ff,
  thorn: 0x8fcf5a,
  anchor: 0xe8cf7e,
  orbit: 0x9fe8ff,
  recall: 0xffb3d9,
  gold: 0xe8cf7e,

  // hero
  skin: 0xf3c9a3,
  skinShade: 0xd59d7f,
  hair: 0xd8743a,
  hairLight: 0xf2a35c,
  hairDark: 0x9c4528,
  cloak: 0x2f4f7a,
  cloakLight: 0x4874aa,
  cloakDark: 0x223759,
  scarf: 0x3fc1b0,
  scarfLight: 0x8ff0de,
  scarfDark: 0x24857e,
  trousers: 0x3a3150,
  boots: 0x5b3b2b,
  brass: 0xe0b14f,
  brassDark: 0xa6762f,
  belt: 0x7a4a2a,
  eye: 0x2a2340,
  white: 0xffffff,
} as const;
