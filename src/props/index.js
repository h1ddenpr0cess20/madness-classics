import { PROPS as ENGINE_PROPS } from 'madness-engine/props';
import bucket from './bucket.js';
import caseModel from './case.js';
import chest from './chest.js';
import clapper from './clapper.js';
import demo from './demo.js';
import globe from './globe.js';
import gold from './gold.js';
import key from './key.js';
import lighter from './lighter.js';
import pass from './pass.js';
import pick from './pick.js';
import popcorn from './popcorn.js';
import potion from './potion.js';
import record from './record.js';
import reel from './reel.js';
import revive from './revive.js';
import suitcase from './suitcase.js';
import tape from './tape.js';
import vinyl from './vinyl.js';
import whetstone from './whetstone.js';

/** The rolling games' own props, by name: their pickups, their treasure and what the tours carry. */
export const CLASSIC_PROPS = {
  bucket, case: caseModel, chest, clapper, demo, globe, gold, key, lighter, pass, pick, popcorn,
  potion, record, reel, revive, suitcase, tape, vinyl, whetstone,
};

/** Every sculpted prop there is, by name: the engine's and these. */
export const PROPS = { ...ENGINE_PROPS, ...CLASSIC_PROPS };

// All else the engine's props export, so that this can stand in for `madness-engine/props`.
export * from 'madness-engine/props';
