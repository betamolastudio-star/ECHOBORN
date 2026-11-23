/**
 * Story presentation in the DOM layer: the dialogue box (portrait in a Resonator lens,
 * typewriter text, choices), subtitles for scenes and Echo Memories, letterbox bars,
 * the skip control, title cards and the memory tint. It shows things; the Director in
 * src/scenes decides when.
 */
import { portraitUrl, type PortraitId } from '../art/characters.ts';
import { L } from '../i18n/index.ts';
import { SPEAKER_NAMES, type Line, type Talk } from '../story/script.ts';
import { esc, h, type UI } from './UI.ts';

const PORTRAIT: Record<string, PortraitId> = { lyra: 'lyra', orren: 'orren', archivist: 'archivist', knight: 'knight', watcher: 'watcher' };
const CPS = 55;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export class StoryUI {
  private readonly ui: UI;
  private readonly root: HTMLElement;
  private barsEl: HTMLElement;
  private subEl: HTMLElement;
  private tintEl: HTMLElement;
  private titleEl: HTMLElement;
  private skipEl: HTMLButtonElement | null = null;
  private subTimer = 0;

  constructor(ui: UI, root: HTMLElement) {
    this.ui = ui;
    this.root = root;
    this.barsEl = h('div', 'story-bars', '<i></i><i></i>');
    this.tintEl = h('div', 'story-tint');
    this.subEl = h('div', 'story-sub');
    this.subEl.setAttribute('aria-live', 'polite');
    this.titleEl = h('div', 'story-title');
    root.append(this.tintEl, this.barsEl, this.subEl, this.titleEl);
  }

  bars(on: boolean): void {
    this.barsEl.classList.toggle('on', on);
    document.body.classList.toggle('cinematic', on);
  }

  /** Opening eyes after the prologue: two lids part, blink once, then open. */
  eyelids(): void {
    const el = h('div', 'story-eyes', '<i></i><i></i>');
    this.root.append(el);
    window.setTimeout(() => el.remove(), 2400);
  }

  memoryTint(on: boolean): void {
    this.tintEl.classList.toggle('on', on);
  }

  /** A subtitle line; resolves after `seconds` (or at once when the scene is being skipped). */
  subtitle(line: Line, seconds: number): Promise<void> {
    const name = line.name === '' ? '' : L(line.name ?? SPEAKER_NAMES[line.who]);
    this.subEl.className = `story-sub on ${line.who === 'voice' || line.name ? 'memory' : ''}`;
    this.subEl.innerHTML = `${name ? `<b>${esc(name)}</b>` : ''}<span>${esc(L(line.text))}</span>`;
    clearTimeout(this.subTimer);
    return new Promise((r) => {
      this.subTimer = window.setTimeout(() => {
        this.subEl.classList.remove('on');
        r();
      }, seconds * 1000);
    });
  }

  clearSubtitle(): void {
    clearTimeout(this.subTimer);
    this.subEl.classList.remove('on');
  }

  title(text: string, sub: string, seconds: number): Promise<void> {
    this.titleEl.innerHTML = `<small>${esc(L(sub))}</small><b>${esc(L(text))}</b>`;
    this.titleEl.classList.add('on');
    return new Promise((r) =>
      window.setTimeout(() => {
        this.titleEl.classList.remove('on');
        r();
      }, seconds * 1000),
    );
  }

  /** Shows the skip control (button, Esc). Returns a remover. */
  skip(onSkip: () => void): () => void {
    this.skipEl?.remove();
    const b = h('button', 'story-skip', `${esc(L('Skip'))} ›`) as HTMLButtonElement;
    b.setAttribute('aria-label', L('Skip'));
    const fire = () => {
      remove();
      onSkip();
    };
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') fire();
    };
    b.addEventListener('click', fire);
    window.addEventListener('keydown', key);
    this.root.append(b);
    this.skipEl = b;
    const remove = () => {
      window.removeEventListener('keydown', key);
      b.remove();
      if (this.skipEl === b) this.skipEl = null;
    };
    return remove;
  }

  /**
   * Plays a conversation in the dialogue box. Resolves with the chosen value (for talks
   * with a choice) or null. Esc skips to the end, or to the choice if there is one:
   * a choice is never made for the player.
   */
  talk(talk: Talk, opts: { seen?: boolean; signal?: { skipped: boolean } } = {}): Promise<string | null> {
    return new Promise((resolve) => {
      const box = h('div', 'story-talk');
      box.innerHTML = `<div class="talk-lens"><img alt=""></div>
        <div class="talk-body"><div class="talk-name"></div><p class="talk-text"></p><i class="talk-more" aria-hidden="true"></i><div class="talk-choices"></div></div>
        <button class="talk-skip btn quiet" type="button">${esc(opts.seen ? L('Skip (seen)') : L('Skip'))}</button>`;
      const img = box.querySelector('img')!;
      const nameEl = box.querySelector('.talk-name') as HTMLElement;
      const textEl = box.querySelector('.talk-text') as HTMLElement;
      const choicesEl = box.querySelector('.talk-choices') as HTMLElement;
      const lens = box.querySelector('.talk-lens') as HTMLElement;
      let lines = talk.lines.slice();
      let i = -1;
      let full = '';
      let shown = 0;
      let typing = 0;
      let choosing = false;
      let done = false;
      document.body.classList.add('talking');
      const finish = (v: string | null) => {
        if (done) return;
        done = true;
        document.body.classList.remove('talking');
        clearInterval(typing);
        close();
        resolve(v);
      };
      const showLine = (ln: Line) => {
        const pid = PORTRAIT[ln.who] ?? 'voice';
        img.src = portraitUrl(pid, ln.mood ?? 'neutral');
        lens.dataset.who = pid;
        nameEl.textContent = L(ln.name ?? SPEAKER_NAMES[ln.who]);
        full = L(ln.text);
        shown = 0;
        clearInterval(typing);
        if (reducedMotion()) {
          shown = full.length;
          textEl.textContent = full;
          box.classList.add('ready');
          return;
        }
        box.classList.remove('ready');
        textEl.textContent = '';
        typing = window.setInterval(() => {
          shown = Math.min(full.length, shown + 2);
          textEl.textContent = full.slice(0, shown);
          if (shown >= full.length) {
            clearInterval(typing);
            box.classList.add('ready');
          }
        }, 2000 / CPS);
      };
      const showChoice = () => {
        const c = talk.choice!;
        choosing = true;
        box.classList.add('choosing');
        choicesEl.innerHTML = `<div class="talk-prompt">${esc(L(c.prompt))}</div>`;
        c.options.forEach((o, k) => {
          const b = h('button', 'btn', `<kbd>${k + 1}</kbd> ${esc(L(o.text))}`) as HTMLButtonElement;
          b.addEventListener('click', () => pick(k));
          choicesEl.append(b);
        });
        (choicesEl.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
      };
      let picked: string | null = null;
      const pick = (k: number) => {
        if (!choosing) return;
        const o = talk.choice!.options[k];
        if (!o) return;
        choosing = false;
        picked = o.value;
        box.classList.remove('choosing');
        choicesEl.innerHTML = '';
        lines = lines.slice(0, i + 1).concat(o.reply);
        next();
      };
      const next = () => {
        if (choosing) return;
        if (shown < full.length && i >= 0) {
          // first press completes the line
          clearInterval(typing);
          shown = full.length;
          textEl.textContent = full;
          box.classList.add('ready');
          return;
        }
        i++;
        if (i < lines.length) showLine(lines[i]);
        else if (talk.choice && picked === null) showChoice();
        else finish(picked);
      };
      const skipAll = () => {
        if (talk.choice && picked === null) {
          // jump to the decision, never past it
          i = lines.length - 1;
          clearInterval(typing);
          shown = full.length;
          showLine(lines[i]);
          clearInterval(typing);
          textEl.textContent = L(lines[i].text);
          shown = full.length;
          showChoice();
          return;
        }
        finish(picked);
      };
      const close = this.ui.open(box, (e) => {
        if (choosing) {
          const n = Number(e.key);
          if (n >= 1 && n <= talk.choice!.options.length) pick(n - 1);
          return;
        }
        if (e.code === 'Escape') skipAll();
        else if (this.ui.confirmKeys(e)) {
          e.preventDefault();
          next();
        }
      });
      box.parentElement?.classList.add('talk-veil');
      // ui.open focuses the first button (here: Skip); Enter must advance, not skip
      queueMicrotask(() => (document.activeElement as HTMLElement | null)?.blur());
      box.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('button')) return;
        next();
      });
      (box.querySelector('.talk-skip') as HTMLButtonElement).addEventListener('click', (e) => {
        e.stopPropagation();
        skipAll();
      });
      if (opts.signal?.skipped) skipAll();
      else next();
    });
  }
}
