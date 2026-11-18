// Ad-hoc probes for Phase 3 test failures. node tools/debug-p3.ts
import { newSave } from '../src/game/save.ts';
import { castEcho } from '../src/sim/echo/caster.ts';
import { EchoWarden } from '../src/sim/enemies2.ts';
import { RootboundSentinel } from '../src/sim/bosses.ts';
import { emptyInput } from '../src/sim/input.ts';
import { DriftSpan, ResinPod } from '../src/sim/props2.ts';
import { TileMap } from '../src/sim/TileMap.ts';
import { World } from '../src/sim/World.ts';
import { createCrossing } from '../src/world/crossing.ts';

const T = (t: number) => t * 16 + 8;
const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step(emptyInput());
};
const arena = () => new World(new TileMap(Array.from({ length: 24 }, (_, y) => Array.from({ length: 36 }, (_, x) => (x === 0 || y === 0 || x === 35 || y === 23 ? '#' : '.')).join(''))), 120, 180, 3);

{
  const save = newSave();
  save.owned = ['anchor'];
  const a = createCrossing(save, 'grove');
  const w = a.world;
  const span = w.props.find((p) => p instanceof DriftSpan) as DriftSpan;
  w.player.respawn(T(42), T(19), w);
  let tries = 0;
  while (Math.abs(span.y - span.alignedY) > 3 && tries++ < 600) run(w, 1);
  castEcho(w, { carrier: 'anchor', infusion: null, x: w.player.x, y: w.player.y, angle: Math.atan2(span.alignedY - w.player.y, span.x - w.player.x), tx: span.x, ty: span.alignedY, power: 1, replay: false });
  run(w, 20);
  w.player.respawn(T(45), T(19), w);
  for (let i = 0; i < 60 * 9; i += 60) {
    run(w, 60);
    console.log('span', i / 60, span.bridged, span.anchored.toFixed(2), 'player', w.player.x.toFixed(0), w.player.y.toFixed(0), 'span', span.x, span.alignedY, w.player.state);
  }
}
{
  const w = arena();
  const wd = new EchoWarden(200, 180);
  w.addEnemy(wd);
  run(w, 40);
  const fire = { dmg: 1, team: 'player' as const, sx: 100, sy: 180, knock: 0, tags: ['fire'] };
  for (let i = 0; i < 4; i++) {
    const hp = wd.hp;
    const d = w.applyHit(wd, fire);
    console.log('warden hit', i, 'dealt', d, 'hp', hp, '->', wd.hp, 'attuned', wd.attuned, 'iframes', wd.iframes, 'active', wd.active);
  }
}
{
  const w = arena();
  const b = new RootboundSentinel(280, 180);
  w.addEnemy(b);
  const pod = new ResinPod(250, 180);
  w.addProp(pod);
  run(w, 60 * 3);
  console.log('boss state', b.state, 'exh', b.exhausted, 'active', b.active, 'hp', b.hp);
  w.areaHit(pod.x, pod.y, 6, { dmg: 1, team: 'player', sx: 0, sy: 0, knock: 0, tags: ['fire'] });
  console.log('pod respawn', pod.respawn, 'effects', w.effects.map((e) => e.kind));
  for (let i = 0; i < 30; i++) {
    run(w, 1);
    if (i % 5 === 0) console.log('t', i, 'boss hp', b.hp.toFixed(1), 'exh', b.exhausted.toFixed(2), b.state);
  }
}
