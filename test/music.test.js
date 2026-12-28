import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { fakeAudio } from './helpers/webaudio.js';

const src = join(dirname(fileURLToPath(import.meta.url)), '../src');

/** Runs `f` with a fake Web Audio as the page's, and gives it the log of what was asked of it. */
async function withAudio(f) {
  const { FakeContext, log } = fakeAudio();
  globalThis.AudioContext = FakeContext;
  try {
    return await f(log);
  } finally {
    delete globalThis.AudioContext;
  }
}

for (const file of readdirSync(join(src, 'music')).filter((f) => /^(band|score)/.test(f))) {
  test(`music/${file}: plays into the audio's music bus`, async () => {
    const { createAudio } = await import('madness-engine/audio');
    const mod = await import(pathToFileURL(join(src, 'music', file)));
    await withAudio((log) => {
      const audio = createAudio();
      audio.wake();
      const make = mod.createBand ?? mod.createScore;
      const player = make(audio.ctx, audio.music, audio.noise);
      const before = log.length;
      if (mod.THEMES) {
        const names = Object.keys(mod.THEMES);
        assert.ok(names.length > 1);
        player.sketch(mod.THEMES[names[0]], 120, 2);
      } else {
        player.sketch?.(mod.themeFor(1), 2);
      }
      if (player.sketch) assert.ok(log.length > before, 'something was played');
    });
  });
}
