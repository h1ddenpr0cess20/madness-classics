#!/usr/bin/env node
/**
 * Moves a game from an engine that had the classics in it to the two packages:
 * every import of `madness-engine/...` whose file is here now becomes one of
 * `madness-classics/...`, and `madness-classics` is added to its package.json.
 *
 *     node scripts/migrate.mjs ../rocknroller          # says what it changed
 *     node scripts/migrate.mjs ../rocknroller --dry    # only says what it would
 *
 * That takes in `madness-engine/audio`: the engine's has been rebuilt since, and
 * the one the games were made with is here, so they sound as they always have.
 * To give a game the new one, send that import back to `madness-engine/audio`.
 *
 * Then `npm install` in the game, and update its `madness-engine` with it.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const SKIP = new Set(['node_modules', 'dist', '.git']);
const SOURCE = /\.(m?js|jsx|ts|tsx|html|vue|svelte)$/;

/** Whether `madness-engine/<path>` is one of the classics: a file of theirs, or a folder with an index. */
export const isClassic = (path) => existsSync(join(SRC, `${path.replace(/\.js$/, '')}.js`)) || existsSync(join(SRC, path, 'index.js'));

/** `text` with its imports of the classics sent to them. */
export const rewrite = (text) => text.replace(/(['"`])madness-engine\/([\w./-]+)\1/g, (all, quote, path) => (isClassic(path) ? `${quote}madness-classics/${path}${quote}` : all));

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (SKIP.has(e.name) || e.isSymbolicLink() ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

/** Moves the game in `dir`; returns the files it changed (or, `dry`, would). */
export function migrate(dir, { dry = false } = {}) {
  const changed = [];
  for (const file of walk(dir)) {
    if (!SOURCE.test(file)) continue;
    const text = readFileSync(file, 'utf8'), next = rewrite(text);
    if (next === text) continue;
    changed.push(relative(dir, file));
    if (!dry) writeFileSync(file, next);
  }
  const manifest = join(dir, 'package.json');
  if (changed.length && existsSync(manifest)) {
    const text = readFileSync(manifest, 'utf8'), pkg = JSON.parse(text);
    if (pkg.dependencies?.['madness-engine'] && !pkg.dependencies['madness-classics']) {
      pkg.dependencies['madness-classics'] = 'github:h1ddenpr0cess20/madness-classics';
      pkg.dependencies = Object.fromEntries(Object.entries(pkg.dependencies).sort(([a], [b]) => (a < b ? -1 : 1)));
      changed.push('package.json');
      if (!dry) writeFileSync(manifest, `${JSON.stringify(pkg, null, 2)}\n`);
    }
  }
  return changed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!dir || !existsSync(dir)) { console.error('usage: node scripts/migrate.mjs <game> [--dry]'); process.exit(1); }
  const changed = migrate(resolve(dir), { dry: process.argv.includes('--dry') });
  console.log(changed.length ? changed.join('\n') : 'nothing of the classics is imported');
}
