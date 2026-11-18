/**
 * Isolated adapter for the CrazyGames HTML5 SDK v3 (https://docs.crazygames.com/sdk/intro/).
 * The rest of the game only talks to this class. Every call is guarded so the game
 * keeps working when the SDK is missing, blocked, or in the "disabled" environment.
 */

type Env = 'local' | 'crazygames' | 'disabled' | 'none';

interface CGSettings {
  muteAudio: boolean;
  disableChat: boolean;
}
interface CGAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (e: { code: string; message: string }) => void;
}
interface CGSDK {
  init(): Promise<void>;
  environment: Env;
  game: {
    gameplayStart(): void;
    gameplayStop(): void;
    loadingStart(): void;
    loadingStop(): void;
    happytime(): void;
    settings: CGSettings;
    addSettingsChangeListener(fn: (s: CGSettings) => void): void;
  };
  ad: {
    requestAd(type: 'midgame' | 'rewarded', cb: CGAdCallbacks): void;
    hasAdblock(): Promise<boolean>;
  };
  data: {
    getItem(k: string): string | null;
    setItem(k: string, v: string): void;
    removeItem(k: string): void;
  };
  user: {
    systemInfo: { locale: string; device: { type: 'desktop' | 'tablet' | 'mobile' } };
  };
}

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

/**
 * Monetisation switch. Basic Launch = false: no ad is ever requested and no ad UI
 * is shown. Flip to true only when CrazyGames enables Full Launch for the game.
 */
export const ADS_ENABLED = false;

export class CrazyGames {
  private sdk: CGSDK | null = null;
  env: Env = 'none';
  private playing = false;
  private loading = false;
  private happyCooldown = 0;
  onMuteChange: (muted: boolean) => void = () => {};

  async init(timeoutMs = 4000): Promise<void> {
    try {
      await withTimeout(loadScript(SDK_URL), timeoutMs);
      const w = window as unknown as { CrazyGames?: { SDK: CGSDK } };
      if (!w.CrazyGames?.SDK) return;
      await withTimeout(w.CrazyGames.SDK.init(), timeoutMs);
      this.sdk = w.CrazyGames.SDK;
      this.env = this.sdk.environment;
      if (this.env === 'disabled') {
        this.sdk = null;
        return;
      }
      this.sdk.game.addSettingsChangeListener((s) => this.onMuteChange(!!s.muteAudio));
    } catch (e) {
      console.info('[echoborn] CrazyGames SDK unavailable, running standalone.', e);
      this.sdk = null;
      this.env = 'none';
    }
  }

  get active(): boolean {
    return this.sdk !== null;
  }

  get muted(): boolean {
    return !!this.sdk?.game.settings?.muteAudio;
  }

  get deviceType(): 'desktop' | 'tablet' | 'mobile' | null {
    return this.sdk?.user.systemInfo?.device?.type ?? null;
  }

  get locale(): string {
    return this.sdk?.user.systemInfo?.locale ?? navigator.language ?? 'en-US';
  }

  loadingStart(): void {
    if (this.loading) return;
    this.loading = true;
    this.safe(() => this.sdk?.game.loadingStart());
  }

  loadingStop(): void {
    if (!this.loading) return;
    this.loading = false;
    this.safe(() => this.sdk?.game.loadingStop());
  }

  /** Only when the player actually has control. Idempotent. */
  gameplayStart(): void {
    if (this.playing) return;
    this.playing = true;
    this.safe(() => this.sdk?.game.gameplayStart());
  }

  gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.safe(() => this.sdk?.game.gameplayStop());
  }

  /** Celebration for meaningful milestones only (first fusion, boss, area cleared). Rate limited. */
  happytime(): void {
    const now = performance.now();
    if (now < this.happyCooldown) return;
    this.happyCooldown = now + 60_000;
    this.safe(() => this.sdk?.game.happytime());
  }

  /**
   * Midgame ad at a natural break. Resolves when gameplay may continue. With ads
   * disabled (Basic Launch) or no SDK it resolves immediately. `onStart` fires only
   * when an ad really starts, which is when audio must be muted.
   */
  requestMidgame(onStart: () => void): Promise<void> {
    if (!ADS_ENABLED || !this.sdk) return Promise.resolve();
    return new Promise((resolve) => {
      this.safe(() =>
        this.sdk!.ad.requestAd('midgame', {
          adStarted: onStart,
          adFinished: () => resolve(),
          adError: () => resolve(),
        }),
      );
    });
  }

  // ---- Data module (progress save)

  /** True when the Data Module is enabled and readable. */
  dataWorks(): boolean {
    try {
      if (!this.sdk) return false;
      this.sdk.data.getItem('echoborn.probe');
      return true;
    } catch {
      return false;
    }
  }

  getItem(k: string): string | null {
    try {
      return this.sdk?.data.getItem(k) ?? null;
    } catch {
      return null;
    }
  }

  setItem(k: string, v: string): boolean {
    try {
      if (!this.sdk) return false;
      this.sdk.data.setItem(k, v);
      return true;
    } catch (e) {
      console.warn('[echoborn] data save failed', e);
      return false;
    }
  }

  private safe(fn: () => void): void {
    try {
      fn();
    } catch (e) {
      console.warn('[echoborn] SDK call failed', e);
    }
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('sdk script failed'));
    document.head.appendChild(s);
  });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}
