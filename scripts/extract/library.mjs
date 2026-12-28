#!/usr/bin/env node
/**
 * Builds the engine's library (`src/characters`, `props`, `heroes`, `scenery`,
 * `textures`, `music`) from the games, by what each thing is:
 *
 *     npm run extract -- --games <folder with the games>
 *
 * Each game file the library takes (`sources.mjs`) has a place in it,
 * `<kind>/<path>`. Two games' files at the same place are the same thing when
 * they are the same text importing the same things (every import is followed,
 * and what it names must be the same too); otherwise they are versions of it.
 * Every version is kept:
 *
 *   - the default, at `<kind>/<path>`, is the version the most games have
 *     (on a tie, the newest game's);
 *   - each other version is at `<kind>/<name>.<game>.js`, after the oldest
 *     game that has it.
 *
 * Nothing is rewritten but the import paths, and what `edits.mjs` says the
 * engine changes. `origins.json` beside this file
 * records where each game's file went, for `verify-drop-in` and for moving a
 * game onto the library. `characters/index.js` and `props/index.js` list every
 * default sculpted model by name.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

import { edited, placeOf } from './edits.mjs';
import { gradesOf, gradesText, indexText, moodsOf, moodText, versions } from './moods.mjs';
import { at } from '../paths.mjs';
import { engineOf, ON_ENGINE, ORDER, SOURCES, SPLIT } from './sources.mjs';
import { split } from './split.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
// Engine-authored library assets are kept when the game-built library is regenerated.
const ENGINE_OWNED = ['props/bowling-ball.js', 'props/book.js', 'props/book-art.js', 'props/bookcase.js', 'props/wood-table.js', 'props/wood-chair.js', 'props/track-light.js', 'props/glass-entry.js'];
ENGINE_OWNED.push('props/baseball.js', 'props/football.js');
export const KINDS = ['characters', 'props', 'heroes', 'scenery', 'textures', 'music'];
export const ORIGINS = join(HERE, 'origins.json');

const md5 = (text) => createHash('md5').update(text).digest('hex');
/** The cores of the long modules (SPLIT): what their versions share. */
const CORES = new Set(Object.values(SPLIT));

const IMPORT = /(\b(?:from|import)\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;
/** `textures/venue.js` as version `metroll`: `textures/venue.metroll.js`. */
const versioned = (path, tag) => path.replace(/\.js$/, `.${tag}.js`);

/**
 * One function of a module on its own, as `rename`: its statement, every
 * top-level statement it uses (and what they use), in the module's order, and
 * the imports of those. Nothing else is changed.
 */
export function lift(source, fn, rename = fn) {
  const { imports, statements } = split(source);
  const declaring = new Map();
  for (const s of statements) for (const n of s.names) declaring.set(n, s);
  const root = declaring.get(fn);
  if (!root) throw new Error(`no function ${fn}`);
  const taken = new Set([root]);
  const used = new Set();
  const queue = [root];
  while (queue.length) {
    for (const n of queue.pop().mentions) {
      const s = declaring.get(n);
      if (s && !taken.has(s)) { taken.add(s); queue.push(s); }
      if (!s) used.add(n);
    }
  }
  const head = imports.map((i) => {
    const kept = i.specifiers.filter((x) => used.has(x.local));
    if (!kept.length) return null;
    if (kept.length === i.specifiers.length) return i.text;
    const ns = kept.find((x) => x.imported === '*');
    if (ns) return `import * as ${ns.local} from '${i.source}';`;
    const def = kept.find((x) => x.imported === 'default');
    const named = kept.filter((x) => x.imported !== 'default').map((x) => (x.local === x.imported ? x.local : `${x.imported} as ${x.local}`));
    return `import ${[def?.local, named.length ? `{ ${named.join(', ')} }` : null].filter(Boolean).join(', ')} from '${i.source}';`;
  }).filter(Boolean);
  const body = statements.filter((s) => taken.has(s)).map((s) => {
    if (s !== root) return s.text;
    const at = s.node.range[0] - s.start;
    const text = `${s.text.slice(0, at)}${s.exported ? '' : 'export '}${s.text.slice(at)}`;
    return text.replace(new RegExp(`\\bfunction ${fn}\\(`), `function ${rename}(`);
  });
  return `${head.join('\n')}${head.length ? '\n\n' : ''}${body.join('\n\n')}\n`;
}

/**
 * What the library has of a game that is on the engine: each file where
 * `origins.json` says it went, as it is there, its imports read from where
 * it is (`at`).
 */
function gatherOwn(game) {
  const origins = JSON.parse(readFileSync(ORIGINS, 'utf8'))[game];
  if (!origins) throw new Error(`${game} is on the engine, but origins.json has nothing of it`);
  return Object.entries(origins).map(([gamePath, path]) => ({
    game, gamePath, at: path, place: placeOf(path), text: readFileSync(at(path), 'utf8'),
  }));
}

/** Every file the library takes from the game in `dir`. */
function gather(game, dir) {
  if (ON_ENGINE.has(game)) return gatherOwn(game);
  const files = [];
  for (const g of SOURCES[game]) {
    if (g.fn) {
      files.push({
        game,
        gamePath: `${g.from}#${g.fn}`,
        place: posix.join(g.kind, g.to ?? '', g.as),
        text: lift(readFileSync(join(dir, g.from), 'utf8'), g.fn, g.name),
      });
      continue;
    }
    const root = join(dir, g.from);
    const names = g.only ?? readdirSync(root).filter((n) => n.endsWith('.js') && statSync(join(root, n)).isFile() && !g.skip?.includes(n));
    for (const name of names) {
      const place = posix.join(g.kind, g.to ?? '', g.as ?? name);
      files.push({
        game,
        gamePath: posix.join(g.from, name),
        place,
        text: edited(place, readFileSync(join(root, name), 'utf8')),
      });
    }
  }
  return files;
}

/**
 * @param dirs  { game: the game's folder }
 * @returns { files, places: Map(place -> versions), origins }
 */
export function plan(dirs) {
  const files = Object.entries(dirs).flatMap(([game, dir]) => gather(game, dir));
  // Where a file is, to read its imports from: in the game, or in the library for a game on the engine.
  const where = (f) => f.at ?? f.gamePath.replace(/#.*$/, '');
  const byGamePath = new Map(files.map((f) => [`${f.game}:${where(f)}`, f]));
  // Where each file is in the library now: a file of a game on the engine may import another game's.
  const prior = existsSync(ORIGINS) ? JSON.parse(readFileSync(ORIGINS, 'utf8')) : {};
  const byLibrary = new Map(files.map((f) => [f.at ?? prior[f.game]?.[f.gamePath], f]).filter(([at]) => at));

  // What each import is: another file the library takes from the same game, or an engine file.
  for (const f of files) {
    f.imports = [...f.text.matchAll(IMPORT)].map((m) => {
      const target = posix.normalize(posix.join(posix.dirname(where(f)), m[3]));
      const dep = byGamePath.get(`${f.game}:${target}`) ?? (f.at ? byLibrary.get(target) : undefined);
      if (dep) return { dep };
      // A file of a game on the engine may import the engine, or the core of the long modules it shares (SPLIT).
      const engine = f.at ? (existsSync(at(target)) && (!KINDS.includes(target.split('/')[0]) || CORES.has(target)) ? target : null) : engineOf(target);
      if (!engine) throw new Error(`${f.game}: ${f.gamePath} imports ${m[3]} (${target}), which is neither in the library nor in the engine`);
      return { engine };
    });
  }

  // A file is what it says and everything it imports: how a game spells the path to an import is neither.
  const closure = (f, seen = []) => {
    if (f.closure) return f.closure;
    if (seen.includes(f)) throw new Error(`import cycle at ${f.game}: ${f.gamePath}`);
    f.closure = md5(`${f.place}|${f.text.replace(IMPORT, '$1$2$2')}|${f.imports.map((i) => (i.dep ? closure(i.dep, [...seen, f]) : i.engine)).join(',')}`);
    return f.closure;
  };
  files.forEach((f) => closure(f));

  // The versions at each place, and which is the default.
  const newest = (games) => Math.max(...games.map((g) => ORDER.indexOf(g)));
  const oldest = (games) => ORDER[Math.min(...games.map((g) => ORDER.indexOf(g)))];
  const places = new Map();
  for (const f of files) {
    if (!places.has(f.place)) places.set(f.place, new Map());
    const versions = places.get(f.place);
    if (!versions.has(f.closure)) versions.set(f.closure, { files: [], games: [] });
    const v = versions.get(f.closure);
    v.files.push(f);
    v.games.push(f.game);
  }
  for (const [place, versions] of places) {
    const ranked = [...versions.values()].sort((a, b) => b.games.length - a.games.length || newest(b.games) - newest(a.games));
    ranked.forEach((v, i) => {
      v.path = i === 0 ? place : versioned(place, oldest(v.games));
      for (const f of v.files) f.path = v.path;
    });
    if (new Set(ranked.map((v) => v.path)).size !== ranked.length) throw new Error(`${place}: two versions would have the same name`);
  }

  const origins = {};
  for (const f of files) (origins[f.game] ??= {})[f.gamePath] = f.path;
  return { files, places, origins };
}

/**
 * Americanizes generated Markdown prose without changing inline code or fenced examples.
 * Source comments remain untouched; only the human-readable catalog presentation is converted.
 */
export function americanizeMarkdown(text) {
  const replacements = [
    [/\bcolourable\b/gi, 'colorable'],
    [/\bcolours\b/gi, 'colors'],
    [/\bcolouring\b/gi, 'coloring'],
    [/\bcoloured\b/gi, 'colored'],
    [/\bcolourful\b/gi, 'colorful'],
    [/\bcolour\b/gi, 'color'],
    [/\bmodelling\b/gi, 'modeling'],
    [/\bmodelled\b/gi, 'modeled'],
    [/\bmillimetres\b/gi, 'millimeters'],
    [/\bmillimetre\b/gi, 'millimeter'],
    [/\bcentimetres\b/gi, 'centimeters'],
    [/\bcentimetre\b/gi, 'centimeter'],
    [/\bkilometres\b/gi, 'kilometers'],
    [/\bkilometre\b/gi, 'kilometer'],
    [/\bmetres\b/gi, 'meters'],
    [/\bmetre\b/gi, 'meter'],
    [/\blitres\b/gi, 'liters'],
    [/\blitre\b/gi, 'liter'],
    [/\bstylised\b/gi, 'stylized'],
    [/\bbehaviour\b/gi, 'behavior'],
    [/\bcatalogue\b/gi, 'catalog'],
    [/\bcentres\b/gi, 'centers'],
    [/\bcentre\b/gi, 'center'],
    [/\bgreys\b/gi, 'grays'],
    [/\bgreyed\b/gi, 'grayed'],
    [/\bgreyer\b/gi, 'grayer'],
    [/\bgreyest\b/gi, 'grayest'],
    [/\bgreyish\b/gi, 'grayish'],
    [/\bgrey\b/gi, 'gray'],
    [/\bfibres\b/gi, 'fibers'],
    [/\bfibre\b/gi, 'fiber'],
    [/\blicences\b/gi, 'licenses'],
    [/\blicence\b/gi, 'license'],
    [/\borganised\b/gi, 'organized'],
    [/\borganise\b/gi, 'organize'],
    [/\boptimised\b/gi, 'optimized'],
    [/\boptimise\b/gi, 'optimize'],
    [/\brealised\b/gi, 'realized'],
    [/\brealise\b/gi, 'realize'],
    [/\brecognised\b/gi, 'recognized'],
    [/\brecognise\b/gi, 'recognize'],
    [/\bcustomised\b/gi, 'customized'],
    [/\bcustomise\b/gi, 'customize'],
    [/\bvisualised\b/gi, 'visualized'],
    [/\bvisualise\b/gi, 'visualize'],
    [/\bspecialised\b/gi, 'specialized'],
    [/\bspecialise\b/gi, 'specialize'],
    [/\bauthorised\b/gi, 'authorized'],
    [/\bauthorise\b/gi, 'authorize'],
    [/\binitialised\b/gi, 'initialized'],
    [/\binitialise\b/gi, 'initialize'],
    [/\bnormalised\b/gi, 'normalized'],
    [/\bnormalise\b/gi, 'normalize'],
    [/\bserialised\b/gi, 'serialized'],
    [/\bserialise\b/gi, 'serialize'],
    [/\bsummarised\b/gi, 'summarized'],
    [/\bsummarise\b/gi, 'summarize'],
    [/\butilised\b/gi, 'utilized'],
    [/\butilise\b/gi, 'utilize'],
    [/\btravellers\b/gi, 'travelers'],
    [/\btraveller\b/gi, 'traveler'],
    [/\btravelling\b/gi, 'traveling'],
    [/\bcancelled\b/gi, 'canceled'],
    [/\blabelled\b/gi, 'labeled'],
    [/\bfavourites\b/gi, 'favorites'],
    [/\bfavourite\b/gi, 'favorite'],
    [/\bfavourable\b/gi, 'favorable'],
    [/\bfavour\b/gi, 'favor'],
    [/\btheatre\b/gi, 'theater'],
    [/\bmoustaches\b/gi, 'mustaches'],
    [/\bmoustache\b/gi, 'mustache'],
    [/\btowards\b/gi, 'toward'],
    [/\bstoreys\b/gi, 'stories'],
    [/\bstorey\b/gi, 'story'],
    [/\baluminium\b/gi, 'aluminum'],
    [/\bmoulds\b/gi, 'molds'],
    [/\bmoulded\b/gi, 'molded'],
    [/\bmoulding\b/gi, 'molding'],
    [/\bmould\b/gi, 'mold'],
    [/\bchequered\b/gi, 'checkered'],
    [/\bwhilst\b/gi, 'while'],
    [/\bamongst\b/gi, 'among'],
    [/\blearnt\b/gi, 'learned'],
    [/\bleant\b/gi, 'leaned'],
    [/\bspelt\b/gi, 'spelled'],
    [/\bspilt\b/gi, 'spilled'],
    [/\bspoilt\b/gi, 'spoiled'],
    [/\bstencilled\b/gi, 'stenciled'],
    [/\bstencilling\b/gi, 'stenciling'],
    [/\bneighbours\b/gi, 'neighbors'],
    [/\bneighbour\b/gi, 'neighbor'],
    [/\bjewellery\b/gi, 'jewelry'],
    [/\btyres\b/gi, 'tires'],
    [/\btyre\b/gi, 'tire'],
    [/\bkerb\b/gi, 'curb'],
    [/\bcheques\b/gi, 'checks'],
    [/\bcheque\b/gi, 'check'],
    [/\bprogramme\b/gi, 'program'],
    [/\bpyjamas\b/gi, 'pajamas'],
    [/\boffence\b/gi, 'offense'],
    [/\bdefence\b/gi, 'defense'],
    [/\bploughed\b/gi, 'plowed'],
    [/\bplough\b/gi, 'plow'],
    [/\bmanoeuvres\b/gi, 'maneuvers'],
    [/\bmanoeuvre\b/gi, 'maneuver'],
    [/\bsulphur\b/gi, 'sulfur'],
    [/\bpractising\b/gi, 'practicing'],
    [/\bpractised\b/gi, 'practiced'],
    [/\bpractise\b/gi, 'practice'],
    [/\bageing\b/gi, 'aging'],
    [/\bhonoured\b/gi, 'honored'],
    [/\bhonouring\b/gi, 'honoring'],
    [/\bhonours\b/gi, 'honors'],
    [/\bhonour\b/gi, 'honor'],
    [/\bhumour\b/gi, 'humor'],
    [/\brumour\b/gi, 'rumor'],
    [/\blabour\b/gi, 'labor'],
    [/\barmour\b/gi, 'armor'],
    [/\bflavour\b/gi, 'flavor'],
    [/\bodour\b/gi, 'odor'],
    [/\bvigour\b/gi, 'vigor'],
    [/\bsaviour\b/gi, 'savior'],
    [/\bharbour\b/gi, 'harbor'],
    [/\bendeavour\b/gi, 'endeavor'],
    [/\bsplendour\b/gi, 'splendor'],
  ];
  const apply = (prose) => replacements.reduce((value, [pattern, replacement]) => value.replace(pattern, (match) => (
    match === match.toUpperCase() ? replacement.toUpperCase()
      : match[0] === match[0].toUpperCase() ? replacement[0].toUpperCase() + replacement.slice(1)
        : replacement
  )), prose);
  let fence = null;
  let fenceLength = 0;
  return text.split('\n').map((line) => {
    const marker = /^\s*(\x60{3,}|~{3,})/.exec(line);
    if (marker) {
      const character = marker[1][0];
      if (fence === null) {
        fence = character;
        fenceLength = marker[1].length;
      } else if (character === fence && marker[1].length >= fenceLength) {
        fence = null;
        fenceLength = 0;
      }
      return line;
    }
    if (fence !== null) return line;
    return line.split(/(\x60+[^\x60]*?\x60+)/g).map((part, index) => index % 2 ? part : apply(part)).join('');
  }).join('\n');
}

/**
 * Every set's mood and every grade, from the games that have them, each at
 * its place in `moods/` (`moods.mjs`).
 */
export async function planMoods(dirs, origins) {
  const found = [];
  for (const [game, dir] of Object.entries(dirs)) found.push(...await moodsOf(game, dir, origins));
  // A mood of a game on the engine is its file as it is (`own`); the others are made from the game.
  const moods = versions(found.map((m) => ({ ...m, text: m.own ?? moodText(m, `moods/${m.name}.js`) })))
    .map((m) => ({ ...m, path: `moods/${m.key}.js` }));
  for (const m of moods) m.text = m.own ?? moodText(m, m.path);
  const graded = [];
  for (const [game, dir] of Object.entries(dirs)) {
    for (const [name, film] of Object.entries(await gradesOf(game, dir))) graded.push({ game, name, film, text: JSON.stringify(film) });
  }
  const grades = versions(graded);
  return { moods, grades, files: { ...Object.fromEntries(moods.map((m) => [m.path, m.text])), 'moods/index.js': indexText(moods), 'moods/grades.js': gradesText(grades) } };
}
