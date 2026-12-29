/**
 * The electric vehicles: built at real size, in meters, with wheels that roll and steer and the model they drive by.
 *
 *     import { createElectricBus } from 'madness-classics/vehicles';
 */
export { createElectricBus, ELECTRIC_BUS, ELECTRIC_BUS_DRIVE } from './electric-bus.js';
export { createElectricCar, ELECTRIC_CAR, ELECTRIC_CAR_DRIVE } from './electric-car.js';
export { createFreighter, FREIGHTER, FREIGHTER_DRIVE } from './freighter.js';

// All else the engine's vehicles export, so that this can stand in for `madness-engine/vehicles`.
export * from 'madness-engine/vehicles';
