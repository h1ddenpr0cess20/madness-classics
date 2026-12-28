import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as GFX from 'madness-engine/gfx';

test('the dungeon draws its lava with the pit shader', async () => {
  const { createDungeonMeshes } = await import('../src/scenery/dungeon.js');
  const quad = { position: new Float32Array([0, -1, 0, 0, -1, 1, 1, -1, 0]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), color: new Float32Array(9), uv: new Float32Array(6) };
  const empty = { position: new Float32Array(0), normal: new Float32Array(0), color: new Float32Array(0), uv: new Float32Array(0) };
  const meshes = createDungeonMeshes(GFX, { tops: empty, walls: empty, lava: quad });
  const lava = meshes.group.children.find((c) => c.name === 'lava');
  assert.ok(lava);
  meshes.update(2.5);
  assert.equal(lava.material.uniforms.uTime.value, 2.5);
});
