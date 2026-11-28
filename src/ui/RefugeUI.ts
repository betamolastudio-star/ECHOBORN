import { CHALLENGES, canBuy, KEYS_NEEDED, MODES, modeAvailable, UNLOCKS, type UnlockDef } from '../game/meta.ts';
import { bindReplays, collectionBody } from './SecretsUI.ts';
import { ALL_MODES, type ModeId, type SaveData } from '../game/save.ts';
import { L } from '../i18n/index.ts';
import { allFusions, ECHOES, getFusion } from '../sim/echo/data.ts';
import { ALL_ECHOES } from '../sim/echo/types.ts';
import { RUN_MODS, type RunModId } from '../sim/runmods.ts';
import { ENVS, type ExpeditionPlan } from '../world/expedition/plan.ts';
import { glyphUrl } from './glyphs.ts';
import { esc, h, type UI } from './UI.ts';

/**
 * Windows of the Hollow Refuge. Each one is opened by walking up to its station; the
 * game layer passes the save and callbacks, these functions only build DOM.
 */

const shardIcon = '<span class="shard-ico" aria-hidden="true"></span>';
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pips = (n: number) => '◆'.repeat(n) + '◇'.repeat(3 - n);

/** The Heart Crystal: spend Memory Shards on permanent unlocks, pick a scarf. */
export function heartShop(ui: UI, save: SaveData, buy: (id: string) => void, equipCosmetic: (id: string | null) => void): void {
  const card = h('div', 'panel card wide shop');
  const render = () => {
    const groups: [UnlockDef['kind'], string][] = [
      ['refuge', L('The Refuge')],
      ['expedition', L('Expeditions')],
      ['resonator', L('Resonator')],
      ['cosmetic', L('Cosmetics')],
    ];
    card.innerHTML = `<div class="shop-head"><div><div class="rarity mythic">${esc(L('Heart Crystal'))}</div><h2>${esc(L('Mend the Heart'))}</h2></div>
      <div class="shards">${shardIcon}<b>${save.shards}</b> <small>${esc(L('Memory Shards'))}</small></div></div>
      <p>${esc(L('Every shard you bring back mends a crack. The Heart answers with something the Refuge can use.'))}</p>
      <div class="shop-list"></div>
      <div class="actions"><button class="btn" data-k="close">${esc(L('Close'))}</button></div>`;
    const list = card.querySelector('.shop-list')!;
    for (const [kind, title] of groups) {
      list.append(h('h3', '', esc(title)));
      for (const u of UNLOCKS.filter((x) => x.kind === kind && (!x.secret || save.unlocks.includes(x.id)))) {
        const state = canBuy(save, u.id);
        const row = h('div', `shop-row ${state}`);
        const owned = state === 'owned';
        const lockText = u.requires === 'story:archivist' ? L('After the Archivist') : u.requires ? L('Needs {name}', { name: L(UNLOCKS.find((x) => x.id === u.requires)!.name) }) : '';
        row.innerHTML = `<div><b>${esc(L(u.name))}</b><small>${esc(L(u.text))}</small>${state === 'locked' ? `<small class="lock">${esc(lockText)}</small>` : ''}</div>`;
        const btn = h('button', 'btn' + (owned ? ' quiet' : ''));
        if (owned && kind === 'cosmetic') {
          const worn = save.cosmetic === u.id;
          btn.textContent = worn ? L('Wearing') : L('Wear');
          btn.addEventListener('click', () => {
            equipCosmetic(worn ? null : u.id);
            render();
          });
        } else if (owned) {
          btn.textContent = L('Owned');
          btn.disabled = true;
        } else {
          btn.innerHTML = `${shardIcon}${u.cost}`;
          btn.disabled = state !== 'ok';
          btn.addEventListener('click', () => {
            buy(u.id);
            render();
          });
        }
        row.append(btn);
        list.append(row);
      }
    }
    card.querySelector('[data-k=close]')!.addEventListener('click', () => ui.closeModal());
  };
  render();
  ui.open(card, (e) => e.code === 'Escape' && ui.closeModal());
}

export interface TableOpts {
  save: SaveData;
  /** The chart on offer for each mode, plus today's Daily Fracture. */
  plans: Record<ModeId, ExpeditionPlan>;
  daily: ExpeditionPlan;
  dailyDone: boolean;
  challengeUnlocked: boolean;
  launch: (plan: ExpeditionPlan) => void;
}

/** The Expedition Table: one card per mode, the Daily Fracture, optional challenge and compass. */
export function expeditionTable(ui: UI, o: TableOpts): void {
  const card = h('div', 'panel card wide table-ui');
  let challenge = false;
  let premod: RunModId | null = null;
  const canPremod = o.save.unlocks.includes('premod') && o.save.modsFound.length > 0;
  const render = () => {
    card.innerHTML = `<div class="shop-head"><div><div class="rarity common">${esc(L('Expedition Table'))}</div><h2>${esc(L('Where is the Fracture loose?'))}</h2></div>
      <div class="shards"><span class="keys">${o.save.keys.length}/${KEYS_NEEDED}</span> <small>${esc(L('Memory Keys'))}</small></div></div>
      <div class="charts"></div>
      <div class="table-opts"></div>
      <div class="actions"><button class="btn quiet" data-k="close">${esc(L('Not yet'))}</button></div>`;
    const charts = card.querySelector('.charts')!;
    const chart = (plan: ExpeditionPlan, title: string, extra: string, locked: string | null) => {
      const m = MODES[plan.mode];
      const best = o.save.runs.best[plan.mode];
      const el = h('div', 'chart' + (locked ? ' locked' : ''));
      el.innerHTML = `<div class="chart-top"><b>${esc(title)}</b><span class="diff" title="${esc(L('Difficulty'))}">${pips(Math.min(3, m.difficulty + (challenge ? 1 : 0)))}</span></div>
        <div class="chart-env">${esc(L(ENVS[plan.env].name))} · ${esc(L('{m} min', { m: m.minutes }))}${best ? ` · ${esc(L('best {t}', { t: fmtTime(best) }))}` : ''}</div>
        <p>${esc(L(m.objective))}</p>
        <small><b>${esc(L('Rewards'))}:</b> ${esc(L(m.rewards))}</small>
        <small><b>${esc(L('Special'))}:</b> ${esc(L(m.special))}${extra ? ' ' + esc(extra) : ''}</small>
        <small class="seed">${esc(L('Chart {seed}', { seed: plan.seed.toString(36).toUpperCase() }))}${o.save.keys.includes(plan.mode) ? ' · ' + esc(L('Key recovered')) : ''}</small>`;
      const go = h('button', 'btn', esc(locked ?? L('Set out')));
      go.disabled = !!locked;
      go.addEventListener('click', () => {
        ui.closeModal();
        o.launch({ ...plan, challenge: plan.daily ? false : challenge, premod });
      });
      el.append(go);
      charts.append(el);
    };
    for (const m of ALL_MODES) chart(o.plans[m], L(MODES[m].name), '', modeAvailable(o.save, m) ? null : L('Unlock at the Heart'));
    chart(o.daily, L('Daily Fracture'), L('Same chart for everyone today. {mode}.', { mode: L(MODES[o.daily.mode].name) }), null);
    if (o.dailyDone) charts.lastElementChild!.querySelector('.seed')!.append(' · ' + L('cleared today'));

    const opts = card.querySelector('.table-opts')!;
    if (o.challengeUnlocked) {
      const lab = h('label', 'setting', `<span>${esc(L('Fractured Expeditions (challenge)'))}</span><input type="checkbox" ${challenge ? 'checked' : ''}><span>${esc(L('Elites everywhere, tougher foes, better rewards'))}</span>`);
      lab.querySelector('input')!.addEventListener('change', (e) => {
        challenge = (e.target as HTMLInputElement).checked;
        render();
      });
      opts.append(lab);
    }
    if (canPremod) {
      const lab = h('label', 'setting', `<span>${esc(L('Fracture compass'))}</span>`);
      const sel = h('select', 'interactive');
      sel.innerHTML = `<option value="">${esc(L('No modifier'))}</option>` + o.save.modsFound.filter((id) => id in RUN_MODS).map((id) => `<option value="${id}" ${premod === id ? 'selected' : ''}>${esc(L(RUN_MODS[id as RunModId].name))}</option>`).join('');
      sel.addEventListener('change', () => {
        premod = (sel.value || null) as RunModId | null;
      });
      lab.append(sel);
      opts.append(lab);
    }
    card.querySelector('[data-k=close]')!.addEventListener('click', () => ui.closeModal());
  };
  render();
  ui.open(card, (e) => e.code === 'Escape' && ui.closeModal());
}

/** The Memory Archive: everything you have found, beaten and learned. */
export function archive(ui: UI, save: SaveData, replay: ((id: string) => void) | null = null): void {
  const card = h('div', 'panel card wide archive-ui');
  const wing = save.unlocks.includes('archive');
  const tabs: [string, string][] = [
    ['echoes', L('Echoes')],
    ['deeds', L('Deeds')],
    ['mastery', L('Mastery')],
  ];
  if (wing) tabs.push(['history', L('History')]);
  // Phase 7: the Collection lives in the Archive
  tabs.push(['relics', L('Lost Relics')], ['secrets', L('Secrets')], ['replays', L('Replays')]);
  let tab = 'echoes';
  const render = () => {
    const fus = allFusions();
    const found = fus.filter((f) => save.fusions.includes(`${f.carrier}>${f.infusion}`)).length;
    let body = '';
    if (tab === 'echoes') {
      body = `<div class="arch-echoes">${ALL_ECHOES.map((id) => {
        const own = save.owned.includes(id);
        return `<div class="arch-echo ${own ? '' : 'dim'}"><img class="glyph" src="${glyphUrl(id, !own)}" alt=""><b>${own ? esc(L(ECHOES[id].name)) : '???'}</b></div>`;
      }).join('')}</div>
      <dl class="role"><dt>${esc(L('Fusions'))}</dt><dd>${esc(L('{a} of {b} discovered', { a: found, b: fus.length }))}</dd></dl>`;
      if (wing) {
        const top = Object.entries(save.fusionUse)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6);
        body += `<h3>${esc(L('Most cast'))}</h3>` + (top.length ? `<ol class="arch-top">${top.map(([id, n]) => { const [a, b] = id.split('>'); const f = getFusion(a as never, b as never); return `<li>${esc(L(f.name))} <small>×${n}</small></li>`; }).join('')}</ol>` : `<p>${esc(L('Nothing cast yet.'))}</p>`);
      }
    } else if (tab === 'deeds') {
      const boss = (id: string, name: string) => `<dt>${esc(L(name))}</dt><dd>${save.bosses.includes(id) ? esc(L('Defeated')) : '—'}</dd>`;
      body = `<dl class="role">
        ${boss('rootbound', 'Rootbound Sentinel')}${boss('knight', 'Fractured Knight')}${boss('archivist', 'The Archivist')}
        <dt>${esc(L('Expeditions'))}</dt><dd>${esc(L('{a} cleared, {b} abandoned', { a: save.runs.completed, b: save.runs.abandoned }))}</dd>
        <dt>${esc(L('Memory Keys'))}</dt><dd>${save.keys.map((k) => esc(L(MODES[k].name))).join(', ') || '—'}</dd>
        ${ALL_MODES.map((m) => `<dt>${esc(L(MODES[m].name))}</dt><dd>${save.runs.best[m] ? esc(L('best {t}', { t: fmtTime(save.runs.best[m]!) })) : '—'}</dd>`).join('')}
        <dt>${esc(L('Secrets'))}</dt><dd>${save.upgrades.length} / 4 · ${save.challenges.includes('secret') ? esc(L('alcove found')) : esc(L('no alcove yet'))}</dd>
        <dt>${esc(L('Time'))}</dt><dd>${fmtTime(save.stats.playTime)}</dd>
      </dl>`;
    } else if (tab === 'mastery') {
      body = `<div class="mastery">${CHALLENGES.map((c) => {
        const done = save.challenges.includes(c.id);
        return `<div class="m-row ${done ? 'done' : ''}"><b>${done ? '✓ ' : ''}${esc(L(c.name))}</b><small>${esc(L(c.text))}</small><span>${shardIcon}${c.shards}</span></div>`;
      }).join('')}</div>`;
    } else if (tab === 'relics' || tab === 'secrets' || tab === 'replays') {
      body = collectionBody(tab, save, !!replay);
    } else {
      body = save.runs.history.length
        ? `<table class="hist"><tr><th>${esc(L('Mode'))}</th><th>${esc(L('Result'))}</th><th>${esc(L('Time'))}</th><th>${shardIcon}</th></tr>${save.runs.history
            .map((r) => `<tr><td>${esc(L(MODES[r.mode].name))}${r.daily ? ' ☀' : ''}${r.challenge ? ' ✦' : ''}</td><td>${r.result === 'clear' ? esc(L('Cleared')) : esc(L('Failed'))}</td><td>${fmtTime(r.time)}</td><td>${r.shards}</td></tr>`)
            .join('')}</table>`
        : `<p>${esc(L('No expeditions yet.'))}</p>`;
    }
    card.innerHTML = `<div class="rarity rare">${esc(L('Memory Archive'))}</div><h2>${esc(L('What the Refuge remembers'))}</h2>
      <div class="tabs">${tabs.map(([k, t]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${esc(t)}</button>`).join('')}</div>
      <div class="arch-body">${body}</div>
      ${wing ? '' : `<small class="lock">${esc(L('The Archive wing (Heart Crystal) adds run history and fusion statistics.'))}</small>`}
      <div class="actions"><button class="btn" data-k="close">${esc(L('Close'))}</button></div>`;
    card.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        tab = b.dataset.tab!;
        render();
      }),
    );
    card.querySelector('[data-k=close]')!.addEventListener('click', () => ui.closeModal());
    bindReplays(card, replay);
  };
  render();
  ui.open(card, (e) => e.code === 'Escape' && ui.closeModal());
}

/** A two-button question (enter the Stacks, leave an expedition...). Resolves true on yes. */
export function confirm(ui: UI, title: string, text: string, yes: string, no: string): Promise<boolean> {
  return new Promise((resolve) => {
    const card = h('div', 'panel card');
    card.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn quiet" data-k="no">${esc(no)}</button><button class="btn" data-k="yes">${esc(yes)}</button></div>`;
    const close = ui.open(card, (e) => e.code === 'Escape' && done(false));
    const done = (v: boolean) => {
      close();
      resolve(v);
    };
    card.querySelector('[data-k=yes]')!.addEventListener('click', () => done(true));
    card.querySelector('[data-k=no]')!.addEventListener('click', () => done(false));
  });
}

/** A villager's line, in a speech panel that never pauses the game. */
export function say(ui: UI, text: string): void {
  ui.hint(text, Math.min(9000, 2500 + text.length * 45));
}

/** Story pages shown one after another (the ending). Resolves after the last one. */
export function storyPages(ui: UI, pages: { kicker: string; title: string; text: string }[], last: string): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const card = h('div', 'panel card story');
    const close = ui.open(card, (e) => ui.confirmKeys(e) && next());
    const render = () => {
      const p = pages[i];
      card.innerHTML = `<div class="rarity mythic">${esc(p.kicker)}</div><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>
        <div class="story-dots">${pages.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
        <div class="actions"><button class="btn">${esc(i === pages.length - 1 ? last : L('Continue'))}</button></div>`;
      card.querySelector('button')!.addEventListener('click', next);
    };
    const next = () => {
      i++;
      if (i >= pages.length) {
        close();
        resolve();
      } else render();
    };
    render();
  });
}
