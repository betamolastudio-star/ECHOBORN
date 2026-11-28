// Counts for the Phase 7 docs: props, decor and micro events per area, designed scene lengths.
// Usage: node tools/phase7-stats.ts
import { newSave } from '../src/game/save.ts';
import { decorFor, propsFor } from '../src/secrets/layout.ts';
import { CHAINS, COLLECTION, RELICS, SECRETS } from '../src/secrets/data.ts';
import { MEMORIES, SCENES, type Step } from '../src/story/script.ts';

const s = newSave();
for (const area of ['grove', 'crossing', 'refuge', 'stacks']) {
  const p = propsFor(area, s);
  const by = (k: string) => p.filter((x) => x.k === k).length;
  console.log(`${area.padEnd(9)} decor ${decorFor(area, s).length}  curios ${by('curio')}  relics ${by('relic')}  targets ${by('target')}  walls ${by('wall')}  wires ${by('wire')}  micro ${by('micro')}`);
}
console.log(`secrets ${SECRETS.length} (secret ${SECRETS.filter((x) => x.cat === 'secret').length}, egg ${SECRETS.filter((x) => x.cat === 'egg').length}, mystery ${SECRETS.filter((x) => x.cat === 'mystery').length}); relics ${RELICS.length} (collection ${COLLECTION.length}); chains ${CHAINS.length}; memories ${MEMORIES.length} (phase 7: ${MEMORIES.filter((m) => m.secret).length})`);

/** Designed length in seconds, without reading time for conversations. */
function length(steps: Step[]): { s: number; talks: number } {
  let t = 0;
  let talks = 0;
  for (const st of steps) {
    if (st.k === 'wait' || st.k === 'cam' || st.k === 'follow' || st.k === 'title') t += st.s;
    else if (st.k === 'say') t += st.s ?? 2.5;
    else if (st.k === 'move' && st.wait) t += st.s;
    else if (st.k === 'remove') t += (st.s ?? 0.4) * 0.5;
    else if (st.k === 'zoom' && st.s > 0.06) t += st.s;
    else if (st.k === 'stage' && st.cmd === 'heroTo') t += st.s ?? 0.5;
    else if (st.k === 'talk') talks++;
  }
  return { s: Math.round(t * 10) / 10, talks };
}
const memorySteps = (m: (typeof MEMORIES)[number]): Step[] => [{ k: 'cam', x: 0, y: 0, s: 0.8 }, { k: 'title', text: '', s: 1.6 }, ...m.steps, { k: 'wait', s: 0.4 }, { k: 'follow', s: 0.5 }];
for (const id of ['scene:rain', 'scene:watcher.returns', 'scene:regret', 'scene:archive.warning', 'scene:ninth', 'scene:remembered', 'scene:vista', 'scene:mushrooms', 'scene:guardian', 'scene:reflection', 'scene:melody', 'scene:seal', 'scene:clock']) {
  const l = length(SCENES[id].steps);
  console.log(`${id.padEnd(24)} ${String(l.s).padStart(5)} s${l.talks ? ` + ${l.talks} conversation` : ''}`);
}
for (const m of MEMORIES.filter((x) => x.secret && x.steps.length)) console.log(`${m.id.padEnd(24)} ${String(length(memorySteps(m)).s).padStart(5)} s (memory)`);
