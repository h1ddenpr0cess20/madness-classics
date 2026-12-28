/**
 * Every classic, to look at from all round: the characters, the props, the
 * street's furniture and traffic, the trees and buildings, the dungeon, the
 * venues' gear and lights, the floors and walls, and the moods to see them in.
 *
 *     npm install          # in the repository, for the engine
 *     npm run viewer
 */
import * as GFX from 'madness-engine/gfx';
import { OrbitControls } from 'madness-engine/gfx/controls';
import { createModel } from 'madness-engine/models/model';
import { createStage } from 'madness-engine/stage';
import { paintRoom } from 'madness-classics/textures/rooms/studio';
import { MOODS } from 'madness-classics/moods';
import { pieces } from './pieces.js';

const $ = (id) => document.getElementById(id);
const CLIPS = ['idle', 'walk', 'run', 'attack', 'cast', 'hit', 'ko', 'win', 'jump', 'leap', 'sit', 'talk'];
const files = import.meta.glob(['../../../src/{characters,props,scenery}/**/*.js', '!**/index.js', '!**/humanoid.js']);
const painters = import.meta.glob('../../../src/textures/{venue,moat}.js');
const isDef = (v) => v && typeof v === 'object' && typeof v.sculpt === 'function';
const where = (path) => path.replace('../../../src/', '').replace(/\.js$/, '');

/** What a file has to show: its sculpted definitions, one by one or in tables, by name. */
function defsOf(mod) {
  const out = new Map();
  for (const [key, value] of Object.entries(mod)) {
    if (isDef(value)) out.set(value, key);
    else if (value && typeof value === 'object' && !Array.isArray(value)) for (const [k, v] of Object.entries(value)) if (isDef(v) && !out.has(v)) out.set(v, k);
  }
  return [...out].map(([def, name]) => ({ def, name }));
}

/** A sculpted thing, baked when it is asked for. A still one has no skeleton: it stands on one bone. */
const sculpted = (path, { def, name }) => ({
  id: name === 'default' ? where(path) : `${where(path)}#${name}`,
  category: where(path).split('/')[0], name: name === 'default' ? where(path).split('/').slice(1).join('/') : `${where(path).split('/').slice(1).join('/')} · ${name}`,
  build() {
    const model = createModel(GFX, def.bones ? def : { ...def, bones: [['root', null, [0, 0, 0]]] }, { detail: 0.8 });
    return { object: model.group, clips: def.animate ? CLIPS : null, pose: def.animate ? (s) => model.pose({ t: s.time % 1.6, seed: 1, speed: 1, ...s }) : null };
  },
});

const slab = (path, name, paint) => ({
  id: `${where(path)}#${name}`, category: 'textures', name: `${where(path).split('/').pop()} · ${name}`,
  build() {
    const made = paint(GFX);
    if (!made?.map) throw new Error('this painter gave no map');
    for (const t of [made.map, made.bump]) if (t) { t.wrapS = t.wrapT = GFX.RepeatWrapping; t.repeat.set(2, 2); }
    const mesh = new GFX.Mesh(new GFX.BoxGeometry(2, 0.1, 2), new GFX.MeshStandardMaterial({ map: made.map, bumpMap: made.bump ?? null, roughness: 0.85 }));
    mesh.position.y = 0.05;
    return { object: mesh };
  },
});

async function catalog() {
  const items = [];
  for (const [path, load] of Object.entries(files)) for (const found of defsOf(await load())) items.push(sculpted(path, found));
  for (const [path, load] of Object.entries(painters)) {
    const mod = await load();
    if (path.endsWith('moat.js')) for (const [name, paint] of Object.entries(mod)) items.push(slab(path, name, paint));
    else for (const [table, set] of Object.entries(mod)) if (/^[A-Z_]+$/.test(table) && set && typeof set === 'object') for (const [name, paint] of Object.entries(set)) if (typeof paint === 'function') items.push(slab(path, `${table.toLowerCase()} ${name}`, paint));
  }
  return [...items, ...pieces().map((p) => ({ ...p, category: p.category.toLowerCase() }))].sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : a.name < b.name ? -1 : 1));
}

const stage = await createStage($('stage'), { room: paintRoom(), fixtures: 4, label: 'classics' });
const controls = new OrbitControls(stage.camera, stage.renderer.domElement);
stage.focus = controls.target;
const ground = new GFX.Mesh(new GFX.PlaneGeometry(40, 40), new GFX.MeshStandardMaterial({ color: '#50545e', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
stage.scene.add(ground);

let shown = null, clock = 0, last = performance.now();

function show(item) {
  if (shown) stage.scene.remove(shown.object);
  shown = null;
  clock = 0;
  $('error').textContent = '';
  let built;
  try { built = item.build({ lights: stage.fixtureLights, stage, detail: 1 }); } catch (err) { $('error').textContent = `${item.id}: ${err.message}`; return; }
  built.pose?.({ clip: 'idle', time: 0, t: 0 });
  stage.scene.add(built.object);
  built.object.updateMatrixWorld(true);
  const box = new GFX.Box3().setFromObject(built.object);
  const center = built.frame ? new GFX.Vector3(...built.frame.center) : box.getCenter(new GFX.Vector3());
  const radius = built.frame?.radius ?? Math.max(0.05, box.getSize(new GFX.Vector3()).length() / 2);
  ground.visible = !built.noFloor;
  controls.target.copy(center);
  stage.camera.position.set(center.x + radius * 1.3, center.y + radius * 0.9, center.z + radius * 2.3);
  stage.camera.near = radius / 50; stage.camera.far = radius * 200;
  stage.camera.updateProjectionMatrix();
  controls.update();
  $('clip').replaceChildren(...(built.clips ?? ['—']).map((c) => new Option(c)));
  $('clip').disabled = !built.clips;
  $('info').textContent = item.id;
  shown = built;
}

const items = await catalog();
const byId = new Map(items.map((i) => [i.id, i]));

function list() {
  const want = $('search').value.trim().toLowerCase(), current = decodeURIComponent(location.hash.slice(1)), out = [];
  let head = null;
  for (const item of items) {
    if (want && !item.id.toLowerCase().includes(want) && !item.name.toLowerCase().includes(want)) continue;
    if (item.category !== head) { head = item.category; out.push(Object.assign(document.createElement('h2'), { textContent: head[0].toUpperCase() + head.slice(1) })); }
    const a = Object.assign(document.createElement('a'), { href: `#${encodeURIComponent(item.id)}`, textContent: item.name });
    if (item.id === current) a.setAttribute('aria-current', 'true');
    out.push(a);
  }
  $('list').replaceChildren(...out);
}
const go = () => { show(byId.get(decodeURIComponent(location.hash.slice(1))) ?? byId.get('characters/punk') ?? items[0]); list(); };
addEventListener('hashchange', go);
$('search').oninput = list;
$('mood').replaceChildren(new Option('Studio', ''), ...Object.keys(MOODS).map((m) => new Option(m)));
$('mood').onchange = () => { if ($('mood').value) stage.setMood(MOODS[$('mood').value]); else location.reload(); };

stage.renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;
  shown?.pose?.({ clip: $('clip').disabled ? 'idle' : $('clip').value, time: clock, t: clock });
  controls.update();
  stage.key.position.copy(controls.target).addScaledVector(stage.keyFrom, 40);
  stage.key.target.position.copy(controls.target);
  stage.render();
});
go();
/** For a test to drive. */
globalThis.viewer = { items, show: (id) => { location.hash = encodeURIComponent(id); }, stage };
