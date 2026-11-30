// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// WARUNG BRAWL: two rival night-market stall owners duel on one keyboard.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock, and round wins needed to take the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

/** How many frames a pressed attack stays buffered while the fighter is busy. */
export const INPUT_BUFFER_FRAMES = 6;

/** Frames of hitstop (both fighters frozen, sparks still flying) per hit class. */
export const HITSTOP = { light: 4, heavy: 7, ko: 12 };

/** Pixel knockback and stun scale with the move's damage; these are the base multipliers. */
export const KNOCKBACK_PER_DAMAGE = 26;
export const HITSTUN_PER_DAMAGE = 1.1;
export const BLOCKSTUN_FRAMES = 9;
export const CHIP_DAMAGE = 1;
export const SWEEP_CHIP_DAMAGE = 2;

export const PALETTE = {
  skyTop: '#241533',
  skyMid: '#57294a',
  skyLow: '#c65f3c',
  horizon: '#f2a65a',
  moon: '#ffe9b8',
  skyline: '#1c1026',
  stallRoof: '#8c2f39',
  stallAwning: '#e8b64c',
  ground: '#3a2a20',
  groundLine: '#57402e',
  lantern: '#ffb347',
  lanternGlow: '#ff9d2e',
  bunting: ['#e84545', '#f2c94c', '#2e86ab', '#7fb069', '#ef8354'],
  text: '#fff3dd',
  muted: '#c9a98c',
  panel: 'rgba(20, 10, 18, 0.72)',
  health: '#7ee787',
  healthLow: '#f2c94c',
  healthCrit: '#e5534b',
  healthBack: '#2a1620',
  meter: '#ffb347',
  meterFull: '#ffd76a',
  spark: '#ffe066',
  blockSpark: '#7dd3fc',
  banner: '#ffd76a',
  ko: '#ff5340',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'warung-brawl.best';
