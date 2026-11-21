// Can Blink reach the star-chart island from the crack's west lip? node tools/debug-island.ts
import { newSave } from '../src/game/save.ts';
import { blinkDestination } from '../src/sim/echo/caster.ts';
import { createCrossing } from '../src/world/crossing.ts';

const a = createCrossing(newSave(), 'grove');
const w = a.world;
const row = (y: number) => Array.from({ length: 16 }, (_, i) => w.map.charAt(40 + i, y)).join('');
for (const y of [29, 30, 31, 32, 33]) console.log(y, row(y), '(cols 40-55)');
for (const sx of [44, 45]) {
  for (const sy of [30, 31, 32]) {
    const x = sx * 16 + 8;
    const y = sy * 16 + 8;
    const free = w.isFree(x, y, 5);
    const d = blinkDestination(w, x, y, 0, 66, 5);
    console.log('from', sx, sy, 'free', free, '-> lands at tile', (d.x / 16).toFixed(1), (d.y / 16).toFixed(1));
  }
}
