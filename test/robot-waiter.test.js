import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as GFX from 'madness-engine/gfx';

// ——— gear, and the hands

import { bake, createModel } from 'madness-engine/models/model';
import waiter from '../src/characters/robot.js';
import tinbot from '../src/characters/tinbot.js';

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('the robot waiter keeps the tray level in every clip he can, and his jaws are whole', () => {
  const m = createModel(GFX, waiter), k = m.skeleton, o = k.index.get('handL') * 12;
  for (const clip of ['idle', 'walk', 'run', 'sit', 'win', 'attack', 'dance', 'hit']) for (const t of [0, 0.3, 0.6, 1]) {
    m.pose({ clip, t, time: t * 2, seed: 1, speed: 1 });
    // (What is up for the tray is +z as sculpted.)
    const z = [2, 6, 10].map((i) => k.matrices[o + i]), up = z[1] / Math.hypot(...z);
    assert.ok(up > 0.995, `${clip} ${t}: the tray is tipped (${up})`);
  }
  // Knocked down, he loses it over the fall: no step from one sixtieth of the clip to the next, nor on going into it.
  const cup = [k.pivots[k.index.get('handL')][0], k.pivots[k.index.get('handL')][1] - 0.03, k.pivots[k.index.get('handL')][2] + 0.03];
  let was = null;
  for (let i = -1; i <= 60; i++) {
    m.pose(i < 0 ? { clip: 'idle', t: 0, time: 0, seed: 1, speed: 1 } : { clip: 'ko', t: i / 60, time: 0, seed: 1, speed: 1 });
    const now = k.point('handL', cup);
    if (was) assert.ok(apart(now, was) < 0.06, `ko ${i}/60: the tray jumps ${apart(now, was)}`);
    was = now;
  }
  // Every scrap of the mesh is a fair size: a jaw too thin for its grid came out as specks in the air.
  for (const def of [waiter, tinbot]) {
    const { position: P, index } = bake(def), root = Array.from({ length: P.length / 3 }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let i = 0; i < index.length; i += 3) { root[find(index[i])] = find(index[i + 1]); root[find(index[i + 1])] = find(index[i + 2]); }
    const size = new Map();
    root.forEach((_, i) => { const r = find(i); size.set(r, (size.get(r) ?? 0) + 1); });
    const specks = [...size.values()].filter((n) => n < 24).length;
    assert.equal(specks, 0, `${def.name}: ${specks} loose specks`);
  }
});
