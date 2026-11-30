// Ember Ring — every tuning number in one place. The arena is a fixed 1280x720 logical
// field; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720, floorY: 648, wallPad: 36 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; a match is best of 3 rounds (first to 2 round wins). */
export const MATCH = { roundSeconds: 60, roundsToWin: 2, maxRounds: 5 };

/** Body box shared by every fighter; the art differs, the frame data does not hide in the art. */
export const BODY = { width: 62, height: 148, walkSpeed: 342, walkBackSpeed: 264, jumpSpeed: 905, gravity: 2350 };

/** Block reduces a hit to chip damage; a blocked heavy still pushes the blocker back. */
export const BLOCK = { chipRatio: 0.12, pushback: 130 };

export const STAGE = {
  skyTop: '#2b1030',
  skyMid: '#57203a',
  skyLow: '#8a3b2e',
  ember: '#ffb347',
  emberHot: '#ff7847',
  stone: '#241d26',
  stoneLight: '#3a2f3d',
  ring: '#17121c',
  rope: '#c8452c',
};

/** The three ember champions. Each trades speed, reach and power differently. */
export const FIGHTERS = [
  {
    id: 'kael',
    name: 'KAEL',
    title: 'the Ash Blade',
    skin: '#d99a6c',
    cloth: '#2e6fb0',
    clothDark: '#1d4a78',
    accent: '#ffd94d',
    hair: '#20242c',
    speedScale: 1.0,
    powerScale: 1.0,
    reachScale: 1.0,
    blurb: 'Balanced sword-adept. No weakness, no mercy.',
  },
  {
    id: 'bruna',
    name: 'BRUNA',
    title: 'the Forge Hammer',
    skin: '#b97a52',
    cloth: '#b03a2e',
    clothDark: '#77241c',
    accent: '#ffb347',
    hair: '#4a2410',
    speedScale: 0.86,
    powerScale: 1.32,
    reachScale: 1.06,
    blurb: 'Slow steps, huge hammer. Two clean hits end arguments.',
  },
  {
    id: 'vex',
    name: 'VEX',
    title: 'the Cinder Daggers',
    skin: '#e8b48c',
    cloth: '#3f9e63',
    clothDark: '#27663f',
    accent: '#b6ff5e',
    hair: '#101010',
    speedScale: 1.18,
    powerScale: 0.8,
    reachScale: 0.88,
    blurb: 'Fastest feet in the ring. Stings from everywhere.',
  },
];

/**
 * Move table. startup/active/recovery in seconds; range is the reach past the attacker's
 * front edge; height decides what it can hit and what blocks it (high blocks standing only,
 * low must be blocked crouching, mid hits either block). Damage is scaled by the fighter.
 */
export const MOVES = {
  jab: { key: 'jab', label: 'Jab', startup: 0.07, active: 0.09, recovery: 0.14, range: 64, height: 'mid', damage: 4, stun: 0.16, blockStun: 0.1, push: 90, lunge: 120 },
  cross: { key: 'cross', label: 'Cross', startup: 0.13, active: 0.1, recovery: 0.24, range: 76, height: 'mid', damage: 7, stun: 0.24, blockStun: 0.14, push: 150, lunge: 170 },
  sweep: { key: 'sweep', label: 'Sweep', startup: 0.15, active: 0.11, recovery: 0.3, range: 84, height: 'low', damage: 8, stun: 0.3, blockStun: 0.16, push: 170, lunge: 60, knockdown: true },
  launcher: { key: 'launcher', label: 'Launcher', startup: 0.19, active: 0.12, recovery: 0.42, range: 66, height: 'mid', damage: 10, stun: 0.34, blockStun: 0.2, push: 210, lunge: 90, launch: 560 },
  bolt: { key: 'bolt', label: 'Ember Bolt', startup: 0.24, active: 0.05, recovery: 0.4, range: 0, height: 'mid', damage: 6, stun: 0.22, blockStun: 0.14, push: 160, lunge: 0, projectileSpeed: 660, meterCost: 25 },
  special: { key: 'special', label: 'Ember Rush', startup: 0.11, active: 0.26, recovery: 0.38, range: 58, height: 'mid', damage: 12, stun: 0.4, blockStun: 0.22, push: 280, lunge: 520, meterCost: 50 },
};

/** Meter: gained by dealing and taking hits; spent on Ember Bolt (25) and Ember Rush (50). */
export const METER = { max: 100, onDeal: 7, onTake: 5, onBlock: 3 };
