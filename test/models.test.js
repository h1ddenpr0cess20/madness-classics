import assert from 'node:assert/strict';
import { test } from 'node:test';

import { build, Sculpt } from 'madness-engine/models/sdf';

test('a person\'s head, hands and shoes are meshes of their own, finer than the body, and the soles are flat on the floor', async () => {
  for (const name of ['tourist', 'punk']) {
    const { default: def } = await import(`../src/characters/${name}.js`);
    const s = new Sculpt();
    def.sculpt(s);
    const parts = s.split();
    for (const part of ['head', 'hands']) {
      assert.ok(parts.has(part), `${name} has ${part}`);
      assert.ok(def.cells[part] < def.cell / 1.5, `${name}'s ${part} is finer`);
    }
    // Ten fingers and two thumbs, each in two.
    assert.ok(parts.get('hands').shapes.filter((x) => x.op === 'add').length >= 24, `${name}'s hands`);
    // The neck goes with the head, into the collar.
    assert.ok(parts.get('head').shapes.some((x) => x.bone === 'neck'), `${name}'s neck`);
    // The shoes are a part of their own, or (in Rock 'n' Roller) only their soles are.
    const shoes = build(parts.get('shoes') ?? parts.get('soles'), { cell: 0.006, bones: def.bones.map(([b]) => b), refine: 0 });
    let low = Infinity, flat = 0;
    for (let v = 0; v < shoes.count; v++) {
      const y = shoes.position[v * 3 + 1];
      low = Math.min(low, y);
      if (y < 0.002 && shoes.normal[v * 3 + 1] < -0.9) flat++;
    }
    assert.ok(low > -0.002 && low < 0.002, `${name}'s soles reach ${low}`);
    assert.ok(flat > 20, `${name}'s soles have ${flat} vertices flat on the floor`);
  }
});

test('what a person wears is put on them: a piece hanging just off the body moves onto it, and a hat comes down onto the head', async () => {
  const { fit } = await import('../src/characters/humanoid.js');
  const s = new Sculpt();
  s.sphere([0, 0.4, 0], 0.1, { bone: 'chest' });
  s.sphere([0, 0.7, 0], 0.08, { bone: 'head' });
  s.part('brows', () => s.sphere([0.03, 0.72, 0.075], 0.004, { bone: 'head' }));
  s.part('kit', () => {
    // A badge a centimeter off the chest, a cap floating over the head, and a prop held well away.
    s.sphere([0, 0.4, 0.115], 0.006, { bone: 'chest' });
    s.cylinder([0, 0.79, 0], 0.09, 0.012, { bone: 'head', round: 0.004 });
    s.sphere([0.3, 0.4, 0], 0.03, { bone: 'chest' });
  });
  const [badge, cap, prop] = s.shapes.filter((x) => x.part === 'kit');
  const before = prop.d([0.3, 0.4, 0]);
  fit(s);
  // The badge now touches the chest: its nearest point is at the chest's surface.
  assert.ok(Math.abs(badge.d([0, 0.4, 0.1])) < 0.003, `badge ${badge.d([0, 0.4, 0.1])}`);
  // The cap has come down: its underside now meets the top of the head.
  assert.ok(cap.d([0, 0.78, 0]) < 0.004, `cap ${cap.d([0, 0.78, 0])}`);
  // The prop is where it was.
  assert.equal(prop.d([0.3, 0.4, 0]), before);
});
