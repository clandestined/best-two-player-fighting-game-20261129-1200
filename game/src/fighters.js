// The two fighters: who they are, how they look, and what each of their moves does.
// Every number that makes the match-up different lives here, in one table per fighter,
// so the match-up can be read (and tuned) without touching the combat code.
//
// Bang Sate is the reach fighter: tall and lean, a long skewer, fast jabs, a heavy thrust
// that reaches across a third of the stage and punishes anyone who whiffs in front of him.
// Mbok Sambal is the power fighter: short and stocky, a mortar and pestle, slower but
// every hit lands harder, and her heavy slam knocks the tall man down if it connects.
//
// A move: startup frames before the hit lands, active frames it can hit, recovery frames
// after it (the whiff punish window), reach in pixels from the fighter's centre, damage,
// knockback in px/s, meter gained on hit, and the hitstop class it causes.

export const FIGHTERS = {
  sate: {
    id: 'sate',
    name: 'BANG SATE',
    title: 'Raja Sate Pasar Malam',
    height: 182,
    width: 62,
    walk: 272,
    jumpVel: -830,
    hp: 100,
    colors: {
      skin: '#c98a5a',
      shirt: '#f59e0b',
      shirtDark: '#b45309',
      pants: '#3f2a1d',
      accent: '#ea580c',
      hat: '#fff7e6',
      weapon: '#d9d4c5',
      weaponGlow: '#ffb347',
    },
    // A tall toque and a long skewer: the silhouette reads at a glance against Sambal.
    silhouette: 'tall',
    specialName: 'API MEMBARA',
    specialLine: 'Skewer of fire!',
    moves: {
      jab: { startup: 6, active: 3, recovery: 9, range: 82, dmg: 4, kb: 130, meter: 6, hitstop: 'light', arc: 'mid' },
      heavy: { startup: 15, active: 4, recovery: 22, range: 138, dmg: 11, kb: 350, meter: 11, hitstop: 'heavy', arc: 'mid' },
      sweep: { startup: 11, active: 4, recovery: 18, range: 96, dmg: 6, kb: 280, meter: 8, hitstop: 'light', arc: 'low', knockdown: true },
      jumpKick: { startup: 7, active: 6, recovery: 10, range: 74, dmg: 6, kb: 210, meter: 7, hitstop: 'light', arc: 'mid' },
      special: { startup: 12, active: 4, recovery: 20, cost: 50, range: 9999, dmg: 9, kb: 270, meter: 0, hitstop: 'heavy', arc: 'mid', projSpeed: 540 },
    },
  },
  sambal: {
    id: 'sambal',
    name: 'MBOK SAMBAL',
    title: 'Ratu Sambal Ulek',
    height: 152,
    width: 78,
    walk: 238,
    jumpVel: -790,
    hp: 100,
    colors: {
      skin: '#a06a42',
      shirt: '#0d9488',
      shirtDark: '#0f766e',
      pants: '#7f1d1d',
      accent: '#dc2626',
      hat: '#0d9488',
      weapon: '#8a6d4b',
      weaponGlow: '#ff6b4a',
    },
    // A headscarf bun and a heavy mortar: short, wide, impossible to mistake for Sate.
    silhouette: 'stocky',
    specialName: 'LEDAKAN SAMBAL',
    specialLine: 'Chili blast!',
    moves: {
      jab: { startup: 7, active: 3, recovery: 11, range: 66, dmg: 5, kb: 150, meter: 6, hitstop: 'light', arc: 'mid' },
      heavy: { startup: 19, active: 5, recovery: 26, range: 100, dmg: 14, kb: 430, meter: 12, hitstop: 'heavy', arc: 'mid' },
      sweep: { startup: 12, active: 4, recovery: 20, range: 88, dmg: 7, kb: 310, meter: 8, hitstop: 'light', arc: 'low', knockdown: true },
      jumpKick: { startup: 8, active: 6, recovery: 10, range: 68, dmg: 7, kb: 230, meter: 7, hitstop: 'light', arc: 'mid' },
      special: { startup: 14, active: 4, recovery: 22, cost: 50, range: 9999, dmg: 11, kb: 300, meter: 0, hitstop: 'heavy', arc: 'mid', projSpeed: 470 },
    },
  },
};

/** A fighter's live state: position, velocity, health, meter, and its state machine. */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // height above the ground; 0 is standing on it
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    hp: def.hp,
    meter: 0,
    wins: 0,
    state: 'idle', // idle | walk | crouch | jump | attack | block | hit | down | ko | win
    stateT: 0, // frames in this state
    attack: null, // { name, move, t, hitDone } while attacking
    attackUsed: null,
    blocking: false,
    onGround: true,
    flash: 0, // frames of white hit-flash left
    downT: 0,
  };
}

/** The fighter's body box, for push-apart and hit tests: [left, right] in stage space. */
export function bodyBox(f) {
  const half = f.def.width / 2;
  return [f.x - half, f.x + half];
}

/** Where a move's hit lands: the leading edge of the fighter, reach pixels out. */
export function attackReach(f, move) {
  const half = f.def.width / 2;
  return f.x + f.facing * (half + move.range);
}
