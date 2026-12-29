# Madness Classics

The characters, sets, bands, gear and buildings of the games [Madness Engine](https://github.com/h1ddenpr0cess20/madness-engine) grew out of: the rolling games (Madness, Dungeon Roller, Catroller, the Rock 'n' Rollers, Metroll, Metrlol, Petroll), Blubber and the Moat series; and the electric car, bus and freighter. They were part of the engine until the engine moved on to its measured, realistic people and things, and they work with it as they did.

| Import | What is there |
|---|---|
| `madness-classics/characters` | The sculpted cast: people, animals, monsters, and the games' own versions of them. `CHARACTERS` has them all by name. |
| `madness-classics/props` | The games' pickups and treasure (`CLASSIC_PROPS`), and everything `madness-engine/props` exports, so it can stand in for it. |
| `madness-classics/moods` | The games' sets: light, sky, reflections, film, weather and music, for `stage.setMood`. |
| `madness-classics/audio` | The sound engine the games were made with, as it was: bursts, tones, jingles and loops. The engine's own has since been rebuilt. |
| `madness-classics/music/…` | The bands and their themes, music theory, and the scores of the Moat games (`moat`, `moat-ii`, `moat-iii`). |
| `madness-classics/venue/…` | Tile-based venues: their rules, physics and meshes ([guide](docs/venue.md)). |
| `madness-classics/scenery/…` | Streets, traffic, light shows, dungeons, mazes and stage gear. |
| `madness-classics/vehicles` | The electric car, bus and freighter, drivable, and everything `madness-engine/vehicles` exports, so it can stand in for it. |
| `madness-classics/buildings` | The Moat series' buildings: the medieval town, California, New York, nine city packs, and Blood Moat's graveyard and Halloween pieces (`buildings/halloween`). |
| `madness-classics/flora` | The low-poly trees and rocks of the Moat games. |
| `madness-classics/textures/…` | Their rooms, skies, floors, walls and roofs. |

[The catalog](docs/library.md) lists what came from which game.

## Use it

```sh
npm install github:h1ddenpr0cess20/madness-engine github:h1ddenpr0cess20/madness-classics
```

```js
import * as GFX from 'madness-engine/gfx';
import { createModel } from 'madness-engine/models/model';
import punk from 'madness-classics/characters/punk';

const model = createModel(GFX, punk);
scene.add(model.group);
model.pose({ clip: 'walk', t, time });
```

The engine is a peer dependency: the game chooses which one, and there is only ever one of it. If the game's bundler config names `madness-engine` (in Vite's `optimizeDeps.exclude`, for instance), name `madness-classics` beside it.

## Move a game to it

A game that is on an engine from before the split keeps working as long as it stays on that engine. To update it, send its imports to the package that has each file now:

```sh
node scripts/migrate.mjs ../rocknroller --dry   # what would change
node scripts/migrate.mjs ../rocknroller
cd ../rocknroller && npm install
```

## Look at it

```sh
npm install
npm run viewer        # every asset, from all round, in any mood
npm run human-world   # Gravemoor at night, and a crowd that has seen you
```

## Work on it

```sh
npm test
npm run lint
npm run verify -- --games ..   # the games beside this one, on this and the installed engine
```

`verify` is described in [adding the engine to a game](docs/dropping-in.md). The library was extracted from the games by `scripts/extract`; the extraction is finished, and its command is gone, because it rebuilt whole folders that now belong to two repositories. What is left of it is what `verify` compares with.

New work belongs in the engine. This repository is for keeping these assets working, and for games that want them.
