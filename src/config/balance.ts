/**
 * All gameplay tunables in one place. Times are in seconds, distances in world pixels.
 * The simulation runs at a fixed 60 ticks per second.
 */
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
export const TILE = 16;

export const BAL = {
  player: {
    maxHp: 6,
    speed: 82,
    accel: 14, // velocity smoothing factor per second
    radius: 5,
    hurtIframes: 0.9,
    attack: {
      // a three-hit combo; index = combo step
      windup: [0.06, 0.06, 0.1],
      active: [0.08, 0.08, 0.1],
      recovery: [0.14, 0.14, 0.24],
      damage: [1, 1, 2],
      range: [24, 24, 28],
      arc: [1.9, 1.9, 2.6], // radians
      knock: [90, 90, 170],
      lunge: [40, 40, 70], // forward step speed during the swing
      comboWindow: 0.32, // time after recovery during which the next press continues the combo
      buffer: 0.2, // input buffering
    },
    dodge: {
      duration: 0.19,
      speed: 230,
      iframes: 0.17,
      cooldown: 0.38,
    },
  },
  resonance: {
    max: 100,
    regenPerSec: 11,
    perMeleeHit: 9,
    fusionPayloadCostFactor: 0.5,
  },
  recording: {
    window: 4.0, // seconds of player history kept
    replaySpeed: 1.5,
    ghostDamageFactor: 0.7,
    minLength: 0.5,
  },
  hitstop: { light: 0.03, heavy: 0.07 },
  enemyContactIframes: 0.15,
} as const;

export type EchoBalance = {
  cost: number;
  cooldown: number;
};

export const ECHO_BAL = {
  ember: { cost: 30, cooldown: 0.9, throwRange: 92, flight: 0.34, fuse: 0.45, radius: 30, damage: 3, knock: 150 },
  blink: { cost: 22, cooldown: 0.7, range: 66, iframes: 0.14, passDamage: 1 },
  pulse: { cost: 34, cooldown: 1.1, radius: 50, expand: 0.24, damage: 1, knock: 210 },
  mirror: { cost: 48, cooldown: 2.4 },
  thorn: { cost: 30, cooldown: 1.2, range: 64, cells: 5, spacing: 9, cellR: 6, life: 4, dmg: 0.7, tickEvery: 0.5 },
  anchor: { cost: 24, cooldown: 0.9, range: 120, speed: 380, root: 1.6, heavySlow: 2.2, stake: 2.5, stakeR: 26, hold: 5 },
  orbit: { cost: 36, cooldown: 2.2, cores: 2, radius: 19, spin: 5.2, life: 5, dmg: 0.7, icd: 0.5 },
  recall: { cost: 26, cooldown: 0.8, range: 100, speed: 330, dmg: 1, pause: 0.1 },
  payload: {
    ember: { radius: 17, damage: 1.5, delay: 0.28, knock: 90 },
    pulse: { radius: 26, knock: 150, damage: 0.5 },
    mirror: { radius: 22, damage: 1, delay: 0.3 },
    blink: { delay: 0.08 },
    thorn: { cells: 3, cellR: 7, life: 3, dmg: 0.5, slow: true },
    anchor: { root: 0.9, fieldR: 24, field: 2.5, pull: 18 },
    orbit: { radius: 15, life: 3, dmg: 0.5 },
    recall: { yank: 220, rewindDelay: 0.8, rewindPower: 0.6 },
  },
  /** Hard caps on simultaneous entities, per family. The oldest is retired when a cap is exceeded. */
  caps: { zone: 10, orbit: 3, temporal: 3, phantom: 6, total: 220 },
} as const;
