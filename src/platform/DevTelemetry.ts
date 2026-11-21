/**
 * Local-only development telemetry. Nothing leaves the browser: sessions are kept in
 * localStorage so a QA tester can export them (window.echobornTelemetry.export()).
 * It is separate from the official SDK events and collects no personal data.
 */
export type Milestone =
  | 'firstFrame'
  | 'firstInput'
  | 'firstMove'
  | 'firstAttack'
  | 'firstEcho'
  | 'firstCast'
  | 'firstFusion'
  | 'firstDeath'
  | 'emberlingKilled'
  | 'meadowClear'
  | 'hollowClear'
  | 'mirrorTaken'
  | 'groveComplete'
  | 'crossingEnter'
  | 'firstNewEcho'
  | 'firstAdvancedFusion'
  | 'codexOpened'
  | 'rootboundPhase2'
  | 'rootboundDefeated'
  | 'anchorPuzzle'
  | 'recallPuzzle'
  | 'knightPhase2'
  | 'knightDefeated'
  | 'crossingComplete'
  | 'refugeEnter'
  | 'forgeOpened'
  | 'firstUnlock'
  | 'firstExpedition'
  | 'firstExpeditionClear'
  | 'firstRunMod'
  | 'firstResidue'
  | 'stacksEnter'
  | 'archivistPhase2'
  | 'archivistPhase3'
  | 'archivistBacklash'
  | 'archivistDefeated'
  | 'endingSeen'
  | 'firstChallengeRun';

interface Session {
  id: string;
  startedAt: string;
  loadMs: number;
  milestones: Partial<Record<Milestone, number>>;
  deaths: number;
  fusionsTried: string[];
  menuSeconds: number;
  playSeconds: number;
  fpsSamples: number[];
  lastObjective: string;
}

const KEY = 'echoborn.telemetry';

export class DevTelemetry {
  private s: Session;
  private t0 = performance.now();
  private menuSince: number | null = null;
  private frames = 0;
  private fpsT = performance.now();

  constructor() {
    this.s = {
      id: Math.random().toString(36).slice(2, 10),
      startedAt: new Date().toISOString(),
      loadMs: Math.round(performance.now()),
      milestones: {},
      deaths: 0,
      fusionsTried: [],
      menuSeconds: 0,
      playSeconds: 0,
      fpsSamples: [],
      lastObjective: '',
    };
    (window as unknown as { echobornTelemetry: unknown }).echobornTelemetry = {
      current: () => this.s,
      export: () => JSON.stringify(this.all(), null, 2),
      clear: () => {
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* ignore */
        }
      },
    };
    window.addEventListener('pagehide', () => this.persist());
  }

  /** Seconds since page load. */
  now(): number {
    return (performance.now() - this.t0) / 1000;
  }

  mark(m: Milestone): void {
    if (this.s.milestones[m] === undefined) {
      this.s.milestones[m] = Math.round(this.now() * 10) / 10;
      this.persist();
    }
  }

  death(): void {
    this.s.deaths++;
    this.mark('firstDeath');
  }

  fusion(id: string): void {
    if (!this.s.fusionsTried.includes(id)) this.s.fusionsTried.push(id);
  }

  objective(text: string): void {
    this.s.lastObjective = text;
  }

  menuOpen(open: boolean): void {
    if (open && this.menuSince === null) this.menuSince = performance.now();
    else if (!open && this.menuSince !== null) {
      this.s.menuSeconds += (performance.now() - this.menuSince) / 1000;
      this.menuSince = null;
    }
  }

  frame(dt: number, playing: boolean): void {
    if (playing) this.s.playSeconds += dt;
    this.frames++;
    const now = performance.now();
    if (now - this.fpsT >= 5000) {
      this.s.fpsSamples.push(Math.round((this.frames * 1000) / (now - this.fpsT)));
      if (this.s.fpsSamples.length > 120) this.s.fpsSamples.shift();
      this.frames = 0;
      this.fpsT = now;
      this.persist();
    }
  }

  get fps(): number {
    return this.s.fpsSamples[this.s.fpsSamples.length - 1] ?? 0;
  }

  private all(): Session[] {
    try {
      const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Session[];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  private persist(): void {
    try {
      const list = this.all().filter((x) => x.id !== this.s.id);
      list.push(this.s);
      while (list.length > 30) list.shift();
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      /* storage blocked: telemetry is optional */
    }
  }
}
