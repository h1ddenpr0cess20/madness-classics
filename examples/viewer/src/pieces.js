/**
 * The classics that are made by code rather than sculpted: the trees, the
 * buildings, the dungeon and the maze, the light fixtures, and the venues'
 * gear, each at the size it is used at and moving as it does.
 */
import * as GFX from 'madness-engine/gfx';
import { Mesher } from 'madness-engine/mesher';
import { createBuildings, FOOTPRINTS, CALIFORNIA_FOOTPRINTS, NEWYORK_FOOTPRINTS, PACK_LABELS, PACK_OF } from 'madness-classics/buildings';
import * as halloween from 'madness-classics/buildings/halloween';
import { FLORA } from 'madness-classics/flora';
import { createDungeonMeshes, createExit, createTorches, flicker } from 'madness-classics/scenery/dungeon';
import { createBlubber } from 'madness-classics/heroes/blubber';
import { createIceCube } from 'madness-classics/scenery/ice';
import { createLightshow } from 'madness-classics/scenery/lightshow';
import { PROPS } from 'madness-classics/scenery/gear/decor';
import { createBumperMesh, createDropMesh, createGateMesh, createLiftMesh, createPanelMesh, createPickupMesh, createPyroMesh } from 'madness-classics/scenery/gear/machinery';
import { BUMPERS, BURSTS, DROPS, RIDES } from 'madness-classics/scenery/gear/travel';
import { createGate, createWallLights } from 'madness-classics/scenery/mazepieces';
import { createBogMaterial } from 'madness-classics/textures/bog';
import { createElectricBus } from 'madness-classics/vehicles/electric-bus';
import { createElectricCar } from 'madness-classics/vehicles/electric-car';
import { createFreighter } from 'madness-classics/vehicles/freighter';

/** A Mesher's finished parts, one mesh each, colored by material name. */
export function meshesOf(parts, colors = {}) {
  const group = new GFX.Group();
  for (const [name, p] of Object.entries(parts)) {
    const g = new GFX.BufferGeometry();
    g.setAttribute('position', new GFX.BufferAttribute(p.pos, 3));
    g.setAttribute('normal', new GFX.BufferAttribute(p.nor, 3));
    g.setAttribute('color', new GFX.BufferAttribute(p.col, 3));
    const m = new GFX.Mesh(g, new GFX.MeshStandardMaterial({ name, vertexColors: true, color: new GFX.Color(colors[name] ?? '#ffffff'), roughness: 0.85, side: GFX.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

const count = (object) => {
  let vertices = 0;
  object.traverse((o) => { vertices += o.geometry?.attributes?.position?.count ?? 0; });
  return vertices;
};

// ———————————————————————————————————————————————— trees

const LEAF = { leafA: '#4f8a3a', leafB: '#5f9a42', leafC: '#6a9a3a', needle: '#2f5d3a' };
const TREES = { palm: 'Date palm', fanPalm: 'Fan palm', redwood: 'Redwood', cypress: 'Cypress', oak: 'Oak', birch: 'Birch', pine: 'Pine', fruitTree: 'Fruit tree (autumn)', boulder: 'Boulders', ore: 'Iron ore' };

const treeItems = () => Object.entries(TREES).map(([key, name]) => ({
  id: `flora/${key}`, category: 'Flora', group: 'flora', name, source: 'flora.js', kind: 'object',
  build({ detail = 1 }) {
    const m = new Mesher();
    FLORA[key](m, { hi: detail >= 1, seed: 3 });
    const object = meshesOf(m.finish(), LEAF);
    return { object, info: { Source: 'flora.js', Version: detail >= 1 ? 'near' : 'far', Vertices: count(object) } };
  },
}));

// ———————————————————————————————————————————————— a stretch of dungeon

const N = 9;
const DUNGEON = {
  cell(x, z) {
    if (x < 0 || z < 0 || x >= N || z >= N) return null;
    if (x === 0 || z === 0 || x === N - 1 || z === N - 1) return { kind: 'wall', h: [1.2, 1.2, 1.2, 1.2] };
    if (x >= 6 && x <= 7 && z >= 2 && z <= 3) return { kind: 'lava', h: [-0.1, -0.1, -0.1, -0.1] };
    if (x >= 6 && x <= 7 && z >= 6 && z <= 7) return { kind: 'exit', h: [0, 0, 0, 0] };
    return { kind: 'floor', h: [0, 0, 0, 0] };
  },
  cols: N, rows: N,
  torches: [{ x: 0, z: 2 }, { x: 0, z: 6 }, { x: 4, z: 0 }, { x: 8, z: 4 }],
};

/** Flat quads for floors and walls, in the arrays a dungeon's meshes are made from. */
function dungeonParts() {
  const parts = () => ({ position: [], normal: [], color: [], uv: [] });
  const tops = parts(), walls = parts(), lava = parts();
  const quad = (p, pts, n, rgb) => {
    // Wound to face along n, whichever way round the corners were given.
    const [a, b, c, d] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    const order = facing >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    const uvs = new Map([[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [d, [0, 1]]]);
    for (const q of order) { p.position.push(...q); p.normal.push(...n); p.color.push(...rgb); p.uv.push(...uvs.get(q)); }
  };
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const c = DUNGEON.cell(x, z);
      if (c.kind === 'lava') { quad(lava, [[x, c.h[0], z], [x + 1, c.h[0], z], [x + 1, c.h[0], z + 1], [x, c.h[0], z + 1]], [0, 1, 0], [1, 1, 1]); continue; }
      const y = Math.max(...c.h);
      quad(c.kind === 'wall' ? walls : tops, [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], [0, 1, 0], c.kind === 'exit' ? [0.8, 0.9, 1] : [1, 1, 1]);
      if (c.kind !== 'wall') continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const o = DUNGEON.cell(x + dx, z + dz);
        if (!o || o.kind === 'wall') continue;
        const xe = dx > 0 ? x + 1 : x, ze = dz > 0 ? z + 1 : z;
        const edge = dx ? [[xe, 0, z], [xe, 0, z + 1], [xe, y, z + 1], [xe, y, z]] : [[x, 0, ze], [x + 1, 0, ze], [x + 1, y, ze], [x, y, ze]];
        quad(walls, edge, [dx, 0, dz], [1, 1, 1]);
      }
    }
  }
  const fin = (p) => ({ position: Float32Array.from(p.position), normal: Float32Array.from(p.normal), color: Float32Array.from(p.color), uv: Float32Array.from(p.uv) });
  return { tops: fin(tops), walls: fin(walls), lava: fin(lava) };
}

const dungeonItem = () => ({
  id: 'scenery/dungeon-room', category: 'Dungeon', group: 'dungeon', name: 'Dungeon room: floor, walls, lava, torches, exit', source: 'scenery/dungeon.js', kind: 'object',
  build({ lights = [] } = {}) {
    const meshes = createDungeonMeshes(GFX, dungeonParts());
    const torches = createTorches(GFX, DUNGEON);
    const exit = createExit(GFX, DUNGEON);
    const group = new GFX.Group();
    group.add(meshes.group, torches.group);
    if (exit) group.add(exit.group);
    group.position.set(-N / 2, 0, -N / 2);
    const holder = new GFX.Group();
    holder.add(group);
    const orange = new GFX.Color('#ff9a3a');
    const pose = ({ time }) => {
      meshes.update(time);
      torches.update(time);
      exit?.update(time);
      lights.forEach((l, i) => {
        const f = torches.flames[i];
        if (!f) { l.intensity = 0; return; }
        l.position.set(f[0] - N / 2, f[1], f[2] - N / 2);
        l.color.copy(orange);
        l.distance = 7;
        l.intensity = 7 * flicker(time, i * 1.91);
      });
    };
    pose({ time: 0 });
    return { object: holder, pose, dark: true, noFloor: true, info: { Source: 'scenery/dungeon.js', Torches: DUNGEON.torches.length, Cells: `${N} × ${N}` } };
  },
});


/** Blubber's pieces: the berry itself, the ice cube that the winter walls are built of, the moon gate, the candles on the walls, and the bog. */
const blubberItems = () => [
  {
    // Floating at its own height, framed on the berry rather than on its halos, which spread far wider.
    id: 'heroes/blubber', category: 'Dungeon', group: 'maze (blubber)', name: 'Blubber, the blueberry', source: 'heroes/blubber.js', kind: 'object',
    build() {
      const berry = createBlubber(GFX, { size: 1 });
      berry.group.position.y = 0.75;
      let last = 0;
      const pose = ({ time }) => { berry.update(Math.max(0, time - last)); last = time; };
      pose({ time: 0.016 });
      return { object: berry.group, pose, frame: { center: [0, 0.75, 0], radius: 0.62 }, info: { Source: 'heroes/blubber.js' } };
    },
  },
  {
    id: 'textures/bog', category: 'Dungeon', group: 'maze (blubber)', name: 'Bog (shader)', source: 'textures/bog.js', kind: 'object',
    build() {
      const material = createBogMaterial(GFX);
      const pool = new GFX.Mesh(new GFX.PlaneGeometry(3, 3, 1, 1), material);
      pool.rotation.x = -Math.PI / 2;
      pool.frustumCulled = false;
      const pose = ({ time }) => { if (material.uniforms?.uTime) material.uniforms.uTime.value = time; };
      pose({ time: 0 });
      return { object: pool, pose, dark: true, info: { Source: 'textures/bog.js' } };
    },
  },
  {
    id: 'scenery/ice-cube', category: 'Dungeon', group: 'maze (blubber)', name: 'Ice cube', source: 'scenery/ice.js', kind: 'object',
    build() {
      const cube = createIceCube(GFX);
      const holder = new GFX.Group();
      holder.add(cube.group);
      holder.position.y = 0.6;
      let last = 0;
      const pose = ({ time }) => { cube.update?.(Math.max(0, time - last)); last = time; };
      return { object: holder, pose, info: { Source: 'scenery/ice.js' } };
    },
  },
  {
    id: 'scenery/moon-gate', category: 'Dungeon', group: 'maze (blubber)', name: 'Moon gate (open)', source: 'scenery/mazepieces.js', kind: 'object',
    build() {
      const gate = createGate(GFX, { x: 0, y: 0, z: 0, size: 1 }, { textures: { wall: 'fieldstone' }, season: 'halloween' });
      gate.open(1);
      const pose = ({ time }) => gate.update(time);
      pose({ time: 0 });
      return { object: gate.group, pose, dark: true, info: { Source: 'scenery/mazepieces.js' } };
    },
  },
  {
    id: 'scenery/wall-candles', category: 'Dungeon', group: 'maze (blubber)', name: 'Wall candles and lamps', source: 'scenery/mazepieces.js', kind: 'object',
    build() {
      const group = new GFX.Group();
      const candles = createWallLights(GFX, [{ x: -0.6, y: 0, z: 0 }, { x: 0.6, y: 0, z: 0 }], 'candles');
      const lamps = createWallLights(GFX, [{ x: 0, y: 0, z: -0.8 }], 'lamp');
      group.add(candles.group, lamps.group);
      const pose = ({ time }) => { candles.update(time); lamps.update(time); };
      pose({ time: 0 });
      return { object: group, pose, dark: true, info: { Source: 'scenery/mazepieces.js' } };
    },
  },
];

// ———————————————————————————————————————————————— what a building carries

/** Puffs of smoke over each chimney, the lamps (on the stage's real lights) and the parts that turn, for a building's model. */
export function dress(model, group, lights = []) {
  const puffs = [];
  const smoke = new GFX.SphereGeometry(0.06, 10, 8);
  for (const at of model.smoke ?? []) {
    for (let i = 0; i < 6; i++) {
      const material = new GFX.MeshBasicMaterial({ color: '#c9c9c9', transparent: true, opacity: 0, depthWrite: false });
      const mesh = new GFX.Mesh(smoke, material);
      group.add(mesh);
      puffs.push({ mesh, material, at, phase: i / 6 });
    }
  }
  const spinners = (model.anim ?? []).filter((a) => a.kind === 'spin').map((a) => {
    const pivot = new GFX.Group();
    pivot.position.set(...a.pivot);
    const inner = meshesOf(a.parts);
    inner.position.set(-a.pivot[0], -a.pivot[1], -a.pivot[2]);
    pivot.add(inner);
    group.add(pivot);
    return { pivot, rate: a.rate };
  });
  const lamps = (model.lights ?? []).slice(0, lights.length);
  if (!puffs.length && !spinners.length && !lamps.length) return null;
  return ({ time }) => {
    for (const p of puffs) {
      const t = (time * 0.25 + p.phase) % 1;
      p.mesh.position.set(p.at[0] + t * 0.15, p.at[1] + t * 0.9, p.at[2]);
      p.mesh.scale.setScalar(1 + t * 3);
      p.material.opacity = 0.5 * Math.sin(Math.PI * t);
    }
    for (const s of spinners) s.pivot.rotation.z = s.rate * Math.PI * 2 * time;
    lights.forEach((l, i) => {
      const lamp = lamps[i];
      if (!lamp) { l.intensity = 0; return; }
      l.position.set(...lamp.at);
      l.color.set(lamp.color);
      l.distance = lamp.reach * 1.5;
      l.intensity = 6 * (1 + 0.1 * Math.sin(time * 9 + i));
    });
  };
}


// ———————————————————————————————————————————————— buildings

function buildingItems() {
  const { graveyard, green } = halloween;
  const buildings = createBuildings({ sizeOf: (type) => FOOTPRINTS[type] ?? [3, 3], models: { graveyard, 'haunted green': green } });
  return buildings.types().map((type) => ({
    id: `buildings/${type}`, category: 'Buildings', group: type in CALIFORNIA_FOOTPRINTS ? 'california' : type in NEWYORK_FOOTPRINTS ? 'new york' : type in PACK_OF ? PACK_LABELS[PACK_OF[type]].toLowerCase() : type in FOOTPRINTS ? 'medieval town' : 'blood moat', name: type, source: 'buildings', kind: 'object',
    options: { level: [1, 2, 3], variant: [0, 1, 2, 3, 4, 5, 6, 7], construction: [0, 0.25, 0.5, 0.75] },
    build({ level = 1, variant = 0, construction = 0, lights = [] }) {
      const model = buildings.modelFor(type, construction ? { level, variant, building: true, progress: construction } : { level, variant });
      const group = new GFX.Group();
      for (const [mat, p] of Object.entries(model.parts)) {
        const g = new GFX.BufferGeometry();
        g.setAttribute('position', new GFX.BufferAttribute(p.pos, 3));
        g.setAttribute('normal', new GFX.BufferAttribute(p.nor, 3));
        g.setAttribute('color', new GFX.BufferAttribute(p.col, 3));
        const m = new GFX.Mesh(g, new GFX.MeshStandardMaterial({ name: mat, vertexColors: true, roughness: 0.85 }));
        m.castShadow = m.receiveShadow = true;
        group.add(m);
      }
      const [w, d] = FOOTPRINTS[type] ?? [3, 3];
      return {
        object: group,
        pose: dress(model, group, lights),
        info: { Source: 'buildings', Footprint: `${w} × ${d} tiles`, Materials: Object.keys(model.parts).join(', '), Vertices: count(group), Lights: model.lights.length, 'Moving parts': model.anim.length, Smokes: model.smoke.length },
        footprint: [w, d],
      };
    },
  }));
}


// ———————————————————————————————————————————————— lights

/** The light fixtures of scenery/lightshow.js: each alone over a flat floor, lit and moving on the beat like in a set. */
const FIXTURES = [
  ['bulb', 'Caged bulb'], ['par', 'PAR can'], ['spot', 'Moving head spotlight'], ['strobe', 'Strobe'], ['ball', 'Mirror ball'],
  ['laser', 'Laser'], ['chandelier', 'Chandelier'], ['festoon', 'Festoon lights'], ['neon', 'Neon sign'], ['klieg', 'Searchlight'],
  ['blinds', 'Venetian blind light'], ['marquee', 'Marquee'], ['streetlamp', 'Street lamp'],
];

/** Lights that would point straight down are turned to throw across the floor, as the house lights in a set are. */
const AIM = { par: { aim: [2.4, 1.2] }, spot: { aim: [2.4, 1.2] } };

function fixtureItem([kind, name]) {
  return {
    id: `lights/${kind}`, category: 'Lights', group: 'lights', name, source: 'scenery/lightshow.js', kind: 'object',
    build({ lights = [] } = {}) {
      const tempo = 120;
      const venue = {
        name: 'viewer', tempo, lowest: 0, palette: {}, look: {}, lamps: [],
        heightAt: () => 0,
        cell: () => ({ kind: 'floor', h: [0, 0, 0, 0] }),
        fixtures: [{ kind, x: 0, z: 0, ...AIM[kind] }],
      };
      const show = createLightshow(GFX, venue);
      const pose = ({ time }) => show.update({ time, beat: (time * tempo) / 60, troll: [0, 0, 0], lights, flashing: true });
      pose({ time: 0 });
      return { object: show.group, pose, dark: true, info: { Source: 'scenery/lightshow.js', Kind: kind, 'Real lights': lights.length, Tempo: `${tempo} bpm` } };
    },
  };
}

// ———————————————————————————————————————————————— stage gear

/**
 * The rock'n'roll games' venues, dressed and rigged: every prop (amps,
 * drums, the bar, pinball, the sights of the tour and the compilation...),
 * every bumper, every drop that comes down on the beat, every ride across
 * a gap, every burst out of the floor, the gates and the breakaway panels,
 * and every pickup, each at the size it is used at, moving as it does.
 */
const GEAR_SIZES = {"amp": [1, 1, 1], "drums": [2, 2, 0.35], "case": [1, 1, 0.8], "bar": [1, 12, 0.9], "table": [1, 1, 0.6], "jukebox": [1, 1, 1], "pool": [3, 2, 0.7], "keg": [1, 1, 0.7], "pinball": [1, 1, 0.9], "rack": [1, 1, 1.1], "console": [6, 2, 0.6], "speaker": [1, 1, 1.2], "racking": [2, 5, 1.3], "seat": [1, 1, 0.8], "piano": [3, 2, 0.88], "dome": [2, 2, 0.9], "bale": [1, 1, 1.4], "loo": [1, 1, 1.3], "barrier": [1, 9, 1], "stands": [17, 11, 2.4], "chairs": [1, 1, 0.8], "cooler": [1, 1, 1.1], "desk": [2, 2, 0.8], "lamp": [1, 1, 1.2], "camera": [1, 1, 1], "chair": [1, 1, 0.9], "rail": [1, 1, 1.1], "sedan": [2, 3, 0.9], "trash": [1, 1, 0.8], "cart": [1, 2, 0.9], "craft": [2, 1, 0.85], "tombstone": [1, 1, 0.7], "trough": [1, 1, 0.6], "mirror": [1, 1, 1], "pod": [1, 1, 1.2], "coffin": [1, 1, 0.6], "bookcase": [1, 1, 1.3], "cabinet": [1, 1, 1.2], "crate": [1, 1, 0.9], "wheel": [1, 1, 0.9], "barrel": [1, 1, 0.7], "cannon": [1, 1, 0.8], "chest": [1, 1, 0.7], "vent": [1, 1, 1], "airbag": [1, 1, 0.6], "statue": [3, 2, 2], "phonebox": [1, 1, 1.6], "bench": [1, 1, 0.9], "fountain": [2, 2, 1.2], "cafe": [1, 1, 0.8], "bookstall": [1, 1, 0.9], "easel": [1, 2, 0.8], "well": [1, 1, 1.2], "planter": [1, 1, 0.8], "candelabra": [1, 1, 0.8], "amphora": [1, 1, 0.7], "summit": [1, 1, 1.6], "stove": [1, 1, 1.2], "skirack": [1, 1, 1], "orange": [1, 1, 1.2], "stall": [1, 1, 0.9], "stones": [12, 1, 0.8], "sarcophagus": [1, 1, 0.6], "vending": [1, 1, 1.4], "karaoke": [2, 1, 0.8], "taiko": [1, 2, 1], "surdo": [1, 9, 0.85], "flagpole": [1, 1, 1], "bbq": [2, 2, 0.9], "umbrella": [2, 1, 0.9], "surfrack": [1, 1, 1.3], "lockers": [1, 3, 1.3], "oildrums": [1, 1, 1.1], "anvil": [1, 1, 1.2], "furnace": [2, 1, 1.3], "limo": [4, 2, 0.7], "motorbike": [2, 1, 0.7], "hottub": [2, 2, 0.7], "van": [3, 2, 0.9], "boombox": [1, 1, 0.6], "tomb": [2, 1, 0.8], "gravestones": [1, 1, 0.8], "couch": [1, 1, 0.7], "boiler": [2, 2, 1.3], "stump": [1, 1, 1.1], "gurney": [1, 2, 0.7], "toxicbarrel": [1, 1, 0.8], "tent": [3, 3, 1.6]};
/** A venue for gear to look at that has nothing else in it. */
const bareVenue = (look = {}) => ({ look, cols: 0, rows: 0, cell: () => null, heightAt: () => 0, lowest: 0 });
const gearItem = (group, name, source, make) => ({
  id: `gear/${group}/${name}`, category: 'Stage gear', group, name, source: `scenery/gear/${source}`, kind: 'object',
  build() {
    const { object, pose, frame } = make();
    return { object, pose, frame, info: { Source: `scenery/gear/${source}` } };
  },
});
const gearItems = () => {
  const items = [];
  for (const kind of Object.keys(PROPS)) {
    const [w, d, rise] = GEAR_SIZES[kind] ?? [1, 1, 1];
    items.push(gearItem('props', kind, 'decor.js', () => {
      const made = PROPS[kind](GFX, { kind, w, d, rise, rot: 0, x: 0, z: 0, base: 0, venue: bareVenue() });
      return { object: made.group, pose: made.update ? ({ time }) => made.update(time, time * 2) : undefined };
    }));
  }
  for (const look of ['post', 'rope', 'podium', 'barrel', 'cactus', 'hydrant', 'drum', ...Object.keys(BUMPERS)]) {
    items.push(gearItem('bumpers', look, look in BUMPERS ? 'bumpers.js' : 'machinery.js', () => {
      const made = createBumperMesh(GFX, { radius: 0.55, look });
      return { object: made.group, pose: ({ time }) => made.update?.(time % 1.6) };
    }));
  }
  for (const crusher of ['speaker', 'sandbag', 'rig', 'boulder', 'piston', 'chandelier', 'crate', ...Object.keys(DROPS)]) {
    items.push(gearItem('drops', crusher, crusher in DROPS ? 'drops.js' : 'machinery.js', () => {
      const made = createDropMesh(GFX, { w: 2, d: 1, height: 0.9, venue: bareVenue({ crusher }) });
      const holder = new GFX.Group();
      holder.add(made.group);
      made.group.position.y = 0.45;
      // Framed on the drop, not the chains it hangs from up into the dark.
      return { object: holder, frame: { center: [0, 1.1, 0], radius: 1.6 }, pose: ({ time }) => made.update?.(0.3 + 0.3 * Math.sin(time * 2), time) };
    }));
  }
  for (const style of ['dolly', 'tram', 'raft', 'cart', 'saucer', 'crowd', 'forklift', 'riser', ...Object.keys(RIDES)]) {
    items.push(gearItem('rides', style, style in RIDES ? 'rides.js' : 'machinery.js', () => {
      const made = createLiftMesh(GFX, { w: 2, d: 2, thickness: 0.5, style, lift: { w: 2, d: 2, to: [4, 0, 0] } });
      const holder = new GFX.Group();
      holder.add(made.group);
      holder.position.y = 0.5;
      return { object: holder, pose: ({ time }) => made.update?.(time) };
    }));
  }
  for (const pyro of ['flame', 'steam', ...Object.keys(BURSTS)]) {
    items.push(gearItem('bursts', pyro, pyro in BURSTS ? 'bursts.js' : 'machinery.js', () => {
      const made = createPyroMesh(GFX, { x: 0, z: 0, w: 1, d: 1, venue: bareVenue(pyro === 'flame' ? {} : { pyro }) });
      return { object: made.group, pose: ({ time }) => { const c = time % 2.4; made.update?.(c < 1 ? Math.sin(c * Math.PI) : 0, c > 1.8 ? (c - 1.8) / 0.6 : 0, time, 0); } };
    }));
  }
  for (const look of [null, 'bars', 'border', 'velvet']) {
    items.push(gearItem('gates', look ?? 'gate', 'machinery.js', () => {
      const made = createGateMesh(GFX, { span: 3, height: 1.5, thickness: 0.18, across: 'x', look });
      made.group.position.y = 0.75;
      const holder = new GFX.Group();
      holder.add(made.group);
      return { object: holder };
    }));
  }
  for (const look of ['flat', 'drywall', 'wood', 'curtain', 'foam', 'steel', 'canvas', 'brick', 'glass', 'backdrop', 'stone', 'snow']) {
    items.push(gearItem('panels', look, 'machinery.js', () => {
      const made = createPanelMesh(GFX, { span: 3, height: 1.5, thickness: 0.18, across: 'x', look });
      made.group.position.y = 0.75;
      const holder = new GFX.Group();
      holder.add(made.group);
      return { object: holder };
    }));
  }
  for (const kind of ['pick', 'popcorn', 'case', 'tape', 'lighter', 'pass', 'record', 'bucket', 'clapper', 'reel', 'suitcase', 'globe', 'vinyl', 'whetstone', 'demo']) {
    items.push(gearItem('pickups', kind, 'machinery.js', () => {
      const made = createPickupMesh(GFX, kind, { amount: 10 });
      return { object: made.group, pose: made.update ? ({ time }) => made.update(time) : undefined };
    }));
  }
  return items;
};

// ———————————————————————————————————————————————— vehicles

/** What the driver does in each clip. */
const DRIVES = { idle: {}, drive: { throttle: 1 }, 'turn left': { throttle: 1, steer: 1 }, 'turn right': { throttle: 1, steer: -1 }, reverse: { brake: 1 } };
const vehicleItems = () => [['electric-car', 'Electric car', createElectricCar], ['electric-bus', 'Electric bus', createElectricBus], ['freighter', 'Electric freighter', createFreighter]].map(([id, name, create]) => ({
  id: `vehicles/${id}`, category: 'Vehicles', group: 'vehicles', name, source: `vehicles/${id}`, kind: 'object',
  build() {
    const vehicle = create(GFX);
    let clip = 'idle', last = 0;
    // Driven as a game drives it, and held where it is.
    const pose = ({ clip: now = 'idle', time = 0 }) => {
      if (now !== clip) { clip = now; vehicle.reset(); last = time; }
      vehicle.update(Math.max(0, time - last), DRIVES[clip] ?? {});
      last = time;
      vehicle.group.position.set(0, 0, 0);
      vehicle.group.rotation.y = 0;
    };
    return { object: vehicle.group, pose, clips: Object.keys(DRIVES) };
  },
}));

export const pieces = () => [...vehicleItems(), ...treeItems(), ...buildingItems(), dungeonItem(), ...blubberItems(), ...FIXTURES.map(fixtureItem), ...gearItems()];
