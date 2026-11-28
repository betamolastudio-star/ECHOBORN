// Prints an area map as ASCII with coordinates (level design aid).
// Usage: node tools/mapdump.ts grove|crossing|refuge
import { buildGroveRows } from '../src/world/groveMap.ts';
import { buildCrossingRows } from '../src/world/crossingMap.ts';
import { buildRefugeRows } from '../src/world/refuge.ts';

const which = process.argv[2] ?? 'grove';
const rows = which === 'crossing' ? buildCrossingRows() : which === 'refuge' ? buildRefugeRows() : buildGroveRows();
const w = rows[0].length;
let head1 = '    ';
let head2 = '    ';
for (let x = 0; x < w; x++) {
  head1 += x % 10 === 0 ? String(x / 10) : ' ';
  head2 += String(x % 10);
}
console.log(head1);
console.log(head2);
rows.forEach((r, y) => console.log(String(y).padStart(3, ' ') + ' ' + r));
