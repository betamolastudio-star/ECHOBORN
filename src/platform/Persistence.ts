import { parseSave, type SaveData } from '../game/save.ts';
import type { CrazyGames } from './CrazyGames.ts';

const KEY = 'echoborn.save.v1';

/**
 * Save storage behind one interface. On CrazyGames with the Data Module enabled the
 * SDK is the single source of truth (as the docs require); everywhere else we use
 * localStorage. Writes are debounced; reads validate and migrate the JSON.
 */
export class Persistence {
  private timer: number | null = null;
  private wiped = false;
  private pending: string | null = null;
  backend: 'crazygames' | 'local' | 'memory';
  private readonly cg: CrazyGames;

  constructor(cg: CrazyGames) {
    this.cg = cg;
    // Use the SDK Data Module only if it actually accepts data (it throws dataModuleDisabled
    // when "Progress Save" was not enabled at submission); otherwise fall back to localStorage.
    if (cg.active && cg.dataWorks()) this.backend = 'crazygames';
    else this.backend = storageWorks() ? 'local' : 'memory';
  }

  load(): SaveData {
    let raw: string | null = null;
    try {
      raw = this.backend === 'crazygames' ? this.cg.getItem(KEY) : this.backend === 'local' ? localStorage.getItem(KEY) : null;
    } catch {
      raw = null;
    }
    return parseSave(raw);
  }

  save(data: SaveData, immediate = false): void {
    if (this.wiped) return;
    this.pending = JSON.stringify(data);
    if (immediate) {
      this.flush();
      return;
    }
    if (this.timer !== null) return;
    this.timer = window.setTimeout(() => this.flush(), 800);
  }

  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const s = this.pending;
    if (s === null) return;
    this.pending = null;
    try {
      if (this.backend === 'crazygames') {
        if (!this.cg.setItem(KEY, s) && storageWorks()) {
          this.backend = 'local';
          localStorage.setItem(KEY, s);
        }
      } else if (this.backend === 'local') localStorage.setItem(KEY, s);
    } catch (e) {
      console.warn('[echoborn] save failed', e);
    }
  }

  wipe(): void {
    // drop anything queued so a pending write can't resurrect the erased save
    this.wiped = true;
    this.pending = null;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      if (this.backend === 'crazygames') this.cg.setItem(KEY, '');
      else if (this.backend === 'local') localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
}

function storageWorks(): boolean {
  try {
    const k = '__echoborn_probe';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
