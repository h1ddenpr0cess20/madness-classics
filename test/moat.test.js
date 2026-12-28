import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Mesher } from 'madness-engine/mesher';
import { createBuildings } from '../src/buildings/index.js';
import * as halloween from '../src/buildings/halloween.js';
import * as paint from '../src/textures/moat.js';

const vertices = (parts) => Object.values(parts).reduce((n, p) => n + p.pos.length / 3, 0);

test('Blood Moat\'s pieces draw, and its graveyard is a building beside the rest', () => {
  for (const [name, draw] of [
    ['pumpkin', (m) => halloween.pumpkin(m, 0, 0, 0, 0.1, { lantern: true })],
    ['scarecrow', (m) => halloween.scarecrow(m, 0, 0)],
    ['corn', (m) => halloween.cornTile(m, 3, 0, true)],
    ['patch', (m) => halloween.patchTile(m, 3, 0, true)],
    ['dead tree', (m) => halloween.deadTree(m, 0, true)],
  ]) {
    const m = new Mesher();
    draw(m);
    const parts = m.finish();
    assert.ok(vertices(parts) > 0, name);
    for (const p of Object.values(parts)) assert.ok(p.pos.every(Number.isFinite), name);
  }
  const { graveyard, green } = halloween;
  const town = createBuildings({ sizeOf: () => [3, 3], models: { graveyard, green } });
  for (const name of ['graveyard', 'green']) assert.ok(vertices(town.modelFor(name, { variant: 1 }).parts) > 100, name);
});

test('the roofs and the ripples each have a painter', () => {
  for (const name of ['thatch', 'roofTile', 'shingle', 'ripples']) assert.equal(typeof paint[name], 'function', name);
});

test('each Moat has its score', async () => {
  for (const name of ['moat', 'moat-ii', 'moat-iii']) assert.equal(typeof (await import(`../src/music/${name}.js`)).createMusic, 'function', name);
});
