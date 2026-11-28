import './ui/ui.css';
import './ui/theme.css';
import './ui/story.css';
import './ui/secrets.css';
import Phaser from 'phaser';
import { Audio } from './audio/Audio.ts';
import { setServices } from './game/services.ts';
import { Input } from './input/Input.ts';
import { CrazyGames } from './platform/CrazyGames.ts';
import { DevTelemetry } from './platform/DevTelemetry.ts';
import { Persistence } from './platform/Persistence.ts';
import { BootScene } from './scenes/BootScene.ts';
import { GameScene } from './scenes/GameScene.ts';
import { UI } from './ui/UI.ts';
import { L, resolveLocale, setLocale } from './i18n/index.ts';
import { settleAbandonedRun } from './game/meta.ts';

/**
 * Integer pixel scale: the view is 400x225 or a bit larger, and every game pixel is
 * a whole number of screen pixels at any iframe size (821x462, 1920x1080, phones...).
 */
function viewSize(): { w: number; h: number; zoom: number } {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const zoom = Math.max(1, Math.floor(Math.min(W / 400, H / 225)));
  return { w: Math.ceil(W / zoom), h: Math.ceil(H / zoom), zoom };
}

async function start(): Promise<void> {
  const params = new URLSearchParams(location.search);
  // store art: ?cover=landscape|portrait|square renders a cover instead of the game
  const cover = params.get('cover');
  if (cover === 'landscape' || cover === 'portrait' || cover === 'square') {
    const { startCover } = await import('./dev/cover.ts');
    await startCover(cover);
    return;
  }
  const debug = params.get('debug') === '1';
  const tele = new DevTelemetry();
  const cg = new CrazyGames();
  await cg.init(params.get('nosdk') === '1' ? 1 : 4000);
  cg.loadingStart();
  const store = new Persistence(cg);
  const save = store.load();
  // ?lang=it forces a language for QA screenshots (debug builds only)
  const forced = debug ? params.get('lang') : null;
  setLocale(resolveLocale(forced ?? save.settings.locale, cg.locale, navigator.language));
  const bootEl = document.getElementById('boot');
  if (bootEl) bootEl.textContent = L('Gathering echoes...');
  // an expedition still marked active was left mid-run (closed tab, reload): it is abandoned, nothing is lost
  if (settleAbandonedRun(save)) {
    save.area = 'refuge';
    (window as unknown as { __abandoned?: boolean }).__abandoned = true;
    store.save(save, true); // settle it now, so a second reload does not count it twice
  }
  const audio = new Audio();
  audio.setVolumes(save.settings.music, save.settings.sfx);
  audio.setPlatformMuted(cg.muted);
  cg.onMuteChange = (m) => audio.setPlatformMuted(m);
  const input = new Input(save.settings.bindings);
  const ui = new UI(document.getElementById('ui')!, input);
  // CrazyGames recommends its systemInfo for device detection; locally we fall back to the first touch.
  const dev = cg.deviceType;
  if (dev === 'mobile' || dev === 'tablet') ui.enableTouch();
  window.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && ui.enableTouch(), { capture: true });
  setServices({ cg, store, save, audio, input, ui, tele, debug, params });

  const v = viewSize();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: v.w,
    height: v.h,
    zoom: v.zoom,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#10202a',
    banner: false,
    audio: { noAudio: true },
    disableContextMenu: true,
    scale: { mode: Phaser.Scale.NONE },
    scene: [BootScene, GameScene],
  });
  window.addEventListener('resize', () => {
    const n = viewSize();
    game.scale.setZoom(n.zoom);
    game.scale.resize(n.w, n.h);
  });
  window.addEventListener('pagehide', () => store.flush());
}

start().catch((e) => {
  console.error(e);
  const boot = document.getElementById('boot');
  if (boot) boot.textContent = L('Something went wrong while starting. Please reload the page.');
});
