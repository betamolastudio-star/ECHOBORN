import { BAL, TICK_RATE } from '../../config/balance.ts';
import type { EchoId } from './types.ts';

/** One sampled frame of the player's state. */
export interface RecFrame {
  x: number;
  y: number;
  facing: number;
  pose: string;
}

/** Actions the Resonator can replay. Mirror casts are never recorded (no recursion). */
export type RecAction =
  | { tick: number; kind: 'slash'; angle: number; step: number }
  | { tick: number; kind: 'dodge'; angle: number }
  | { tick: number; kind: 'cast'; angle: number; tx: number; ty: number; carrier: EchoId };

export interface Recording {
  frames: RecFrame[];
  /** Action ticks are relative to frames[0]. */
  actions: RecAction[];
  seconds: number;
}

/**
 * Fixed-size ring buffer of the last N seconds of player state, sampled once per
 * simulation tick. Because the simulation itself is fixed-step, a recording is
 * identical regardless of the display refresh rate.
 */
export class Recorder {
  readonly capacity: number;
  private frames: RecFrame[];
  private head = 0; // index of next write
  private count = 0;
  private actions: RecAction[] = [];
  private lastTick = -1;

  constructor(seconds: number = BAL.recording.window) {
    this.capacity = Math.round(seconds * TICK_RATE);
    this.frames = new Array(this.capacity);
  }

  record(tick: number, f: RecFrame): void {
    this.frames[this.head] = { x: f.x, y: f.y, facing: f.facing, pose: f.pose };
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
    this.lastTick = tick;
    // drop actions that fell out of the window
    const oldest = tick - this.count + 1;
    while (this.actions.length && this.actions[0].tick < oldest) this.actions.shift();
  }

  /** Actions are stamped with the tick they happened on (the frame recorded on that tick). */
  pushAction(a: RecAction): void {
    if (a.kind === 'cast' && a.carrier === 'mirror') return;
    this.actions.push(a);
  }

  clear(): void {
    this.head = 0;
    this.count = 0;
    this.actions = [];
  }

  get length(): number {
    return this.count;
  }

  /** Chronological frame access without copying (0 = oldest). */
  frameAt(i: number): RecFrame {
    const start = (this.head - this.count + this.capacity) % this.capacity;
    return this.frames[(start + i) % this.capacity];
  }

  /** Returns a copy in chronological order. */
  snapshot(): Recording {
    const frames: RecFrame[] = [];
    const start = (this.head - this.count + this.capacity) % this.capacity;
    for (let i = 0; i < this.count; i++) frames.push(this.frames[(start + i) % this.capacity]);
    const firstTick = this.lastTick - this.count + 1;
    const actions = this.actions.map((a) => ({ ...a, tick: a.tick - firstTick }));
    return { frames, actions, seconds: this.count / TICK_RATE };
  }
}
