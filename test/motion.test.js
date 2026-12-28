import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { Skeleton } from 'madness-engine/models/rig';
import { reachHand } from '../src/characters/humanoid.js';

const near = (a, b, e, note) => assert.ok(Math.abs(a - b) <= e, `${note ?? ''} ${a} is not within ${e} of ${b}`);

/** What `rot` (Rz·Ry·Rx) turns the three axes to: the same for the same turn, however its angles are put. */
function axes([x, y, z]) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
}

test('a hand reaches what it is sent to', async () => {
  const def = (await import('../src/characters/officeguy.js')).default, k = new Skeleton(def.bones);
  const hand = k.pivots[k.index.get('handL')], grip = [hand[0], hand[1] - 0.0155, hand[2]];
  for (let i = 0; i < 100; i++) {
    k.reset();
    def.animate(k, { clip: ['walk', 'idle'][i % 2], t: 0, time: i * 0.13, seed: 0, speed: 1 });
    const goal = [0.09 + 0.03 * Math.sin(i), 0.42 + 0.03 * Math.cos(i * 1.7), 0.15];
    reachHand(k, 'L', grip, goal);
    near(Math.hypot(...k.point('handL', grip).map((v, a) => v - goal[a])), 0, 1e-3, i);
  }
});

test('nothing in the cast jumps from one frame to the next in its idle and walk', async () => {
  const dir = new URL('../src/characters/', import.meta.url), bad = [];
  for (const file of readdirSync(dir)) {
    if (!/^[\w-]+\.js$/.test(file)) continue;
    const def = (await import(new URL(file, dir).href)).default;
    if (!def?.bones || !def.animate) continue;
    const k = new Skeleton(def.bones), step = 1 / 1000;
    for (const clip of ['idle', 'walk']) {
      let last = null;
      for (let i = 0; i < 2000; i++) {
        k.reset();
        def.animate(k, { clip, t: 0, time: 3 + i * step, seed: 0, speed: 1 });
        const now = k.pose.flatMap((p) => [...axes(p.rot), ...p.move]);
        // A thousandth of a second on, no bone has turned a tenth of a radian (100 a second).
        const j = last ? now.findIndex((v, n) => Math.abs(v - last[n]) > 0.1) : -1;
        if (j >= 0) { bad.push(`${file} ${clip} ${def.bones[Math.floor(j / 12)][0]} at ${(3 + i * step).toFixed(3)}`); break; }
        last = now;
      }
    }
  }
  assert.deepEqual(bad, []);
});
