import { parseSave, type SaveData } from '../game/save.ts';
import type { CrazyGames } from './CrazyGames.ts';

const KEY = 'echoborn.save.v1';
/** A second copy: if the main save is ever unreadable (cut-off write, manual edit), progress survives. */
const BACKUP = 'echoborn.save.v1.bak';
const readable = (raw: string | null): boolean => {
  if (!raw) return false;
  try {
    const o = JSON.parse(raw);
    return !!o && typeof o === 'object';
  } catch {
    return false;
  }
};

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
    const read = (k: string): string | null => {
      try {
        return this.backend === 'crazygames' ? this.cg.getItem(k) : this.backend === 'local' ? localStorage.getItem(k) : null;
      } catch {
        return null;
      }
    };
    const raw = read(KEY);
    if (raw && !readable(raw)) {
      const bak = read(BACKUP);
      if (readable(bak)) {
        console.warn('[echoborn] main save unreadable: restored the backup copy');
        this.restored = true;
        return parseSave(bak);
      }
    }
    return parseSave(raw);
  }

  /** True when the last load had to fall back to the backup copy. */
  restored = false;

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
        } else this.cg.setItem(BACKUP, s);
      } else if (this.backend === 'local') {
        localStorage.setItem(KEY, s);
        localStorage.setItem(BACKUP, s);
      }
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
      if (this.backend === 'crazygames') {
        this.cg.setItem(KEY, '');
        this.cg.setItem(BACKUP, '');
      } else if (this.backend === 'local') {
        localStorage.removeItem(KEY);
        localStorage.removeItem(BACKUP);
      }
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
