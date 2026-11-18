/**
 * Per-tick input snapshot consumed by the simulation. Button presses are edges that
 * the input layer latches until a tick consumes them, so no press is lost when the
 * display runs faster or slower than the simulation.
 */
export interface InputState {
  moveX: number;
  moveY: number;
  /** Aim point in world pixels (pointer) or null when using auto-aim (touch, gamepad-less). */
  aimX: number | null;
  aimY: number | null;
  attack: boolean;
  attackHeld: boolean;
  dodge: boolean;
  echo: boolean;
  swap: boolean;
  interact: boolean;
}

export const emptyInput = (): InputState => ({
  moveX: 0,
  moveY: 0,
  aimX: null,
  aimY: null,
  attack: false,
  attackHeld: false,
  dodge: false,
  echo: false,
  swap: false,
  interact: false,
});
