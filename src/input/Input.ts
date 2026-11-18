import type { ActionName } from '../game/save.ts';
import { emptyInput, type InputState } from '../sim/input.ts';

type SimButton = 'attack' | 'echo' | 'dodge' | 'swap' | 'interact';
const SIM_BUTTONS: SimButton[] = ['attack', 'echo', 'dodge', 'swap', 'interact'];

/**
 * Collects keyboard (by physical key position, so WASD becomes ZQSD on AZERTY
 * automatically), mouse and touch into a per-tick InputState. Presses are latched
 * until a simulation tick consumes them.
 */
export class Input {
  private held = new Set<string>();
  private latched = new Set<SimButton>();
  private bindings: Record<ActionName, string[]>;
  private codeToAction = new Map<string, ActionName>();
  private touchMove = { x: 0, y: 0 };
  private mouseDown = { left: false, right: false };
  private lastAttackRepeat = 0;
  pointerScreen: { x: number; y: number } | null = null;
  /** True once the player has used the mouse; switches aim from auto to pointer. */
  usingPointer = false;
  usingTouch = false;
  enabled = true;
  /** Called for UI-level actions (codex, pause). */
  onUiAction: (a: 'codex' | 'pause') => void = () => {};
  /** Called on any first input, for telemetry and audio unlock. */
  onAnyInput: () => void = () => {};
  /** When set, the next key press is captured for remapping instead of played. */
  captureNext: ((code: string) => void) | null = null;
  private layoutMap: Map<string, string> | null = null;

  constructor(bindings: Record<ActionName, string[]>) {
    this.bindings = bindings;
    this.rebuild();
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('blur', () => this.releaseAll());
    const kb = (navigator as unknown as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard;
    kb?.getLayoutMap?.()
      .then((m) => (this.layoutMap = m))
      .catch(() => {});
  }

  setBindings(b: Record<ActionName, string[]>): void {
    this.bindings = b;
    this.rebuild();
  }

  private rebuild(): void {
    this.codeToAction.clear();
    for (const [action, codes] of Object.entries(this.bindings) as [ActionName, string[]][]) for (const c of codes) this.codeToAction.set(c, action);
  }

  /** Human label for a key code, respecting the user's keyboard layout when the browser exposes it. */
  keyLabel(code: string): string {
    const fromLayout = this.layoutMap?.get(code);
    if (fromLayout) return fromLayout.length === 1 ? fromLayout.toUpperCase() : fromLayout;
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    const names: Record<string, string> = { Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Tab: 'Tab', ShiftLeft: 'Shift', ShiftRight: 'Shift', Enter: 'Enter' };
    return names[code] ?? code;
  }

  labelFor(action: ActionName): string {
    const c = this.bindings[action]?.[0];
    return c ? this.keyLabel(c) : '—';
  }

  movementLabel(): string {
    return ['up', 'left', 'down', 'right'].map((a) => this.labelFor(a as ActionName)).join('');
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.captureNext) {
      e.preventDefault();
      const cb = this.captureNext;
      this.captureNext = null;
      cb(e.code);
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const action = this.codeToAction.get(e.code);
    // keep the page from scrolling or moving focus inside the iframe
    if (action || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!action) return;
    this.onAnyInput();
    if (e.repeat) return;
    this.held.add(e.code);
    if (action === 'codex' || action === 'pause') {
      this.onUiAction(action);
      return;
    }
    if (this.enabled && (SIM_BUTTONS as string[]).includes(action)) this.latched.add(action as SimButton);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  releaseAll(): void {
    this.held.clear();
    this.latched.clear();
    this.mouseDown.left = this.mouseDown.right = false;
    this.touchMove = { x: 0, y: 0 };
  }

  // ---- pointer (wired by the scene, which knows the canvas)

  pointerMove(x: number, y: number): void {
    this.pointerScreen = { x, y };
    if (!this.usingTouch) this.usingPointer = true;
  }

  pointerButton(button: number, down: boolean): void {
    if (this.usingTouch) return;
    this.onAnyInput();
    this.usingPointer = true;
    if (button === 0) {
      this.mouseDown.left = down;
      if (down && this.enabled) {
        this.latched.add('attack');
        this.lastAttackRepeat = performance.now();
      }
    } else if (button === 2) {
      this.mouseDown.right = down;
      if (down && this.enabled) this.latched.add('echo');
    }
  }

  // ---- touch (wired by the touch UI)

  setTouchMove(x: number, y: number): void {
    this.usingTouch = true;
    this.usingPointer = false;
    this.touchMove = { x, y };
  }

  press(b: SimButton): void {
    this.onAnyInput();
    if (this.enabled) this.latched.add(b);
  }

  private axis(neg: ActionName, pos: ActionName): number {
    const down = (a: ActionName) => this.bindings[a].some((c) => this.held.has(c));
    return (down(pos) ? 1 : 0) - (down(neg) ? 1 : 0);
  }

  /** Builds the state for one simulation tick and consumes latched presses. */
  consume(aim: { x: number; y: number } | null): InputState {
    const s = emptyInput();
    if (!this.enabled) {
      this.latched.clear();
      return s;
    }
    let mx = this.axis('left', 'right') + this.touchMove.x;
    let my = this.axis('up', 'down') + this.touchMove.y;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    s.moveX = mx;
    s.moveY = my;
    if (this.usingPointer && aim) {
      s.aimX = aim.x;
      s.aimY = aim.y;
    }
    // holding the mouse keeps the combo going at a steady rhythm
    if (this.mouseDown.left && performance.now() - this.lastAttackRepeat > 260) {
      this.latched.add('attack');
      this.lastAttackRepeat = performance.now();
    }
    s.attackHeld = this.mouseDown.left || this.bindings.attack.some((c) => this.held.has(c));
    for (const b of SIM_BUTTONS) if (this.latched.has(b)) s[b] = true;
    this.latched.clear();
    return s;
  }
}
