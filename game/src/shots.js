// The screenshot scenes behind ?shot=start|play|clash|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot, so the frame is what a real
// game looks like and the same seed always gives the same frame.
//
// The autopilot is deliberately readable: close the distance, attack when in range, block
// when the opponent winds up, jump out of a corner sometimes, spend meter on a special
// when it is full. The play scene stops the instant a heavy hit lands, frozen in hitstop
// with the spark still up; the clash scene stops with a special projectile mid-flight;
// the end scene lets one fighter win the round and freezes on the K.O. banner.

import { STEP, ROUND_TIME } from './config.js';
import { EVENT_HIT, EVENT_KO } from './combat.js';
import { createWorld, resetMatch, stepWorld } from './world.js';

const START_SECONDS = 4;
const PLAY_LIMIT_SECONDS = 40;
const END_LIMIT_SECONDS = 300;

function blankInput() {
  return { move: 0, jump: false, block: false, attack: null };
}

/**
 * One autopilot decision for `me` against `foe`: a per-step input in the same shape the
 * keyboard produces. `aggro` (0..1) sets how often it attacks; `passive` makes it stand
 * and eat hits, which is how the end scene guarantees a winner.
 */
export function autopilot(world, me, foe, aggro, passive) {
  const input = blankInput();
  const rng = world.rng;
  if (passive) {
    // Stand there, occasionally block — a sitting duck for the end scene.
    if (rng() < 0.25) input.block = true;
    return input;
  }
  const dist = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const foeAttacking = foe.state === 'attack' && foe.attack && foe.attack.t < foe.attack.move.startup + 2;

  if (me.state === 'hit' || me.state === 'down' || me.state === 'ko') return input;

  if (foeAttacking && dist < 200 && rng() < 0.55) {
    input.block = true;
    return input;
  }
  if (me.meter >= 50 && dist > 260 && rng() < 0.5) {
    input.attack = 'special';
    return input;
  }
  if (dist > 150) {
    input.move = dir;
    if (rng() < 0.02) input.jump = true;
    return input;
  }
  // In range: pick a move. Heavy is the money shot, so it is common; the sweep keeps
  // a blocking opponent honest; a jump kick sometimes comes out of nowhere.
  const roll = rng();
  if (roll < 0.34 * aggro) input.attack = 'heavy';
  else if (roll < 0.62 * aggro) input.attack = 'jab';
  else if (roll < 0.78 * aggro) input.attack = 'sweep';
  else if (roll < 0.86 * aggro && me.onGround) input.jump = true;
  else if (foe.state === 'block' && rng() < 0.6) input.attack = 'sweep';
  else if (rng() < 0.1) input.move = -dir;
  return input;
}

function runFight(world, seconds, stopAt) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const [f1, f2] = world.fighters;
    const events = stepWorld(
      world,
      autopilot(world, f1, f2, 1, false),
      autopilot(world, f2, f1, 1, false),
    );
    if (stopAt && stopAt(world, events)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - start: the title screen, fighters idling on the market stage.
 * - play: a real fight frozen the instant a heavy hit lands (hitstop + spark up).
 * - clash: a real fight frozen with a special projectile mid-flight and a block spark.
 * - end: a real fight played to a knockout, frozen on the K.O. banner.
 */
export function stageShot(name, world) {
  resetMatch(world);
  if (name !== 'play' && name !== 'clash' && name !== 'end') {
    world.phase = 'title';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, blankInput(), blankInput());
    return { screen: 'title' };
  }
  // Skip the intro banner: the scenes are mid-fight frames.
  world.phase = 'fight';
  world.phaseT = 0;
  world.banner = null;

  if (name === 'play') {
    const landed = runFight(world, PLAY_LIMIT_SECONDS, (w, events) => {
      if (!(events & EVENT_HIT)) return false;
      const [f1, f2] = w.fighters;
      const hitter = f1.attackUsed === 'heavy' || f2.attackUsed === 'heavy';
      return hitter && w.hitstop > 0;
    });
    if (!landed) {
      // No heavy landed in the window: take any hit frame we can find instead.
      runFight(world, 10, (w, events) => (events & EVENT_HIT) && w.hitstop > 0);
    }
    return { screen: 'play' };
  }

  if (name === 'clash') {
    // Both fighters start with a full meter, so the specials come out early and often.
    world.fighters[0].meter = 100;
    world.fighters[1].meter = 100;
    const caught = runFight(world, PLAY_LIMIT_SECONDS, (w) => {
      // A special projectile roughly mid-stage, between the two fighters.
      const p = w.projectiles[0];
      return !!p && p.x > 520 && p.x < 760;
    });
    if (!caught) {
      // Fall back: any projectile in flight will do.
      runFight(world, 10, (w) => w.projectiles.length > 0);
    }
    return { screen: 'play' };
  }

  // end: Sate fights hard, Sambal stands passive, so the round ends in a knockout.
  const steps = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    const [f1, f2] = world.fighters;
    const events = stepWorld(world, autopilot(world, f1, f2, 1, false), autopilot(world, f2, f1, 1, true));
    if (events & EVENT_KO) break;
    if (world.phase === 'roundEnd') break;
  }
  // Let the K.O. banner settle for a beat so the frame shows it at full size.
  for (let i = 0; i < 24; i += 1) stepWorld(world, blankInput(), blankInput());
  return { screen: 'play' };
}

export { createWorld, ROUND_TIME };
