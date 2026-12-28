/**
 * Where a library file is. The engine and the classics were one repository, and
 * the tools here still name files as they were in it (`characters/punk.js`,
 * `physics.js`): `at` finds each in whichever of the two has it now.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CLASSICS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
/** The engine's `src`, from the `madness-engine` that is installed. */
export const ENGINE = join(dirname(fileURLToPath(import.meta.resolve('madness-engine/gfx'))), '..');
export const at = (path) => (existsSync(join(CLASSICS, path)) ? join(CLASSICS, path) : join(ENGINE, path));
/** Which of the two packages a library file is in. */
export const packageOf = (path) => (existsSync(join(CLASSICS, path)) ? 'madness-classics' : 'madness-engine');
