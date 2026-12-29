/**
 * Takes one function of a game's module on its own, as the library was taken
 * from the games: `verify` lifts a painter out of the game again to compare it
 * with the library's.
 */
import { split } from './split.mjs';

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
