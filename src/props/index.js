import { PROPS as ENGINE_PROPS } from 'madness-engine/props';
import bucket from './bucket.js';
import caseModel from './case.js';
import chest from './chest.js';
import clapper from './clapper.js';
import demo from './demo.js';
import globe from './globe.js';
import gold from './gold.js';
import { bones, cauldron, coffin, cross, deadtree, haybale, mushrooms, obelisk, scarecrow, tombstone } from './halloween.js';
import { barrel, cornshock, gourd, haystack, table, whitepumpkin } from './harvest.js';
import key from './key.js';
import lighter from './lighter.js';
import pass from './pass.js';
import pick from './pick.js';
import popcorn from './popcorn.js';
import potion from './potion.js';
import { bigpumpkin, jack, pumpkin, pumpkinpile } from './pumpkin.js';
import record from './record.js';
import reel from './reel.js';
import revive from './revive.js';
import suitcase from './suitcase.js';
import { candycane, candycorn, caramelapple, gumdrop, lollipop, peppermint, sweet } from './sweets.js';
import tape from './tape.js';
import vinyl from './vinyl.js';
import whetstone from './whetstone.js';
import { crystals, pine, snowball, snowheap, snowlantern, snowrock } from './winter.js';

/** The rolling games' own props, by name: their pickups, their treasure and what the tours carry; and Blubber's, through its year. */
export const CLASSIC_PROPS = {
  bucket, case: caseModel, chest, clapper, demo, globe, gold, key, lighter, pass, pick, popcorn,
  potion, record, reel, revive, suitcase, tape, vinyl, whetstone,
  // Blubber's: the pumpkins, the harvest, the sweets, the graveyard and the winter.
  pumpkin, jack, bigpumpkin, pumpkinpile, whitepumpkin, gourd, cornshock, barrel, haystack, table,
  sweet, candycorn, lollipop, caramelapple, peppermint, gumdrop, candycane,
  haybale, deadtree, scarecrow, tombstone, cross, obelisk, coffin, bones, mushrooms, cauldron,
  snowheap, snowlantern, snowball, pine, snowrock, crystals,
};

/** Every sculpted prop there is, by name: the engine's and these. */
export const PROPS = { ...ENGINE_PROPS, ...CLASSIC_PROPS };

// All else the engine's props export, so that this can stand in for `madness-engine/props`.
export * from 'madness-engine/props';
