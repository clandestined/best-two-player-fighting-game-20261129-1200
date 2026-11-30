// The match: its phases, the round clock, the banners, and the glue between input,
// combat and the renderer. A match is best of 3 rounds at 60 seconds; a round ends on
// a knockout or on the clock, and the match ends when one fighter holds two rounds.
//
// Phases: title → intro (ROUND n banner) → fight → roundEnd (K.O. banner, slow beat)
// → intro … → matchEnd (winner banner). The world owns the seeded RNG, so a staged
// screenshot scene is the same frame on every run.

import { FIELD, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { FIGHTERS, createFighter } from './fighters.js';
import { createRandom } from './random.js';
import { EVENT_KO, stepFight, stepEffects } from './combat.js';

export const EVENT_ROUND_END = 32;
export const EVENT_MATCH_END = 64;

const INTRO_FRAMES = 95;
const FIGHT_FRAMES = 50;
const ROUND_END_FRAMES = 120;

export function createWorld(seed) {
  const world = {
    seed,
    rng: createRandom(seed),
    fighters: [],
    projectiles: [],
    particles: [],
    sparks: [],
    floats: [],
    phase: 'title',
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME * 60,
    hitstop: 0,
    shake: 0,
    banner: null,
    time: 0,
    roundWinner: null,
    matchWinner: null,
    best: '',
  };
  resetFighters(world);
  return world;
}

function resetFighters(world) {
  world.fighters = [
    createFighter(FIGHTERS.sate, 420, 1),
    createFighter(FIGHTERS.sambal, 860, -1),
  ];
  world.projectiles = [];
  world.particles = [];
  world.sparks = [];
  world.floats = [];
  world.hitstop = 0;
  world.shake = 0;
}

export function resetMatch(world) {
  world.round = 1;
  world.roundWinner = null;
  world.matchWinner = null;
  resetFighters(world);
  startRound(world);
}

function startRound(world) {
  const wins = [world.fighters[0].wins, world.fighters[1].wins];
  resetFighters(world);
  world.fighters[0].wins = wins[0];
  world.fighters[1].wins = wins[1];
  world.timer = ROUND_TIME * 60;
  world.phase = 'intro';
  world.phaseT = 0;
  world.banner = { text: `ROUND ${world.round}`, sub: 'Best of 3 · 60 seconds', t: 0, dur: INTRO_FRAMES, color: '#ffd76a' };
}

function showBanner(world, text, sub, dur, color) {
  world.banner = { text, sub: sub ?? '', t: 0, dur, color: color ?? '#ffd76a' };
}

/**
 * One fixed step of the match. `input1`/`input2` are the per-step inputs from input.js
 * (or the autopilot in shot mode). Returns an event bitmask for sounds and announcements.
 */
export function stepWorld(world, input1, input2) {
  world.time += STEP;
  if (world.banner) {
    world.banner.t += 1;
    if (world.banner.t >= world.banner.dur) world.banner = null;
  }
  world.phaseT += 1;

  if (world.phase === 'title' || world.phase === 'matchEnd') {
    // Idle animation on the title screen: the fighters shift and breathe.
    stepEffects(world);
    return 0;
  }
  if (world.phase === 'intro') {
    stepEffects(world);
    if (world.phaseT >= INTRO_FRAMES) {
      world.phase = 'fight';
      world.phaseT = 0;
      showBanner(world, 'FIGHT!', '', FIGHT_FRAMES, '#7ee787');
    }
    return 0;
  }
  if (world.phase === 'roundEnd') {
    stepEffects(world);
    if (world.phaseT >= ROUND_END_FRAMES) {
      if (world.matchWinner) {
        world.phase = 'matchEnd';
        world.phaseT = 0;
        return EVENT_MATCH_END;
      }
      world.round += 1;
      startRound(world);
    }
    return 0;
  }

  // Live fighting.
  const events = stepFight(world, input1, input2);
  world.timer -= 1;
  if (events & EVENT_KO) {
    return endRound(world, events);
  }
  if (world.timer <= 0) {
    world.timer = 0;
    return endRound(world, events);
  }
  return events;
}

function endRound(world, events) {
  const [f1, f2] = world.fighters;
  let winner = null;
  let text = 'K.O.!';
  if (f1.hp <= 0 && f2.hp <= 0) {
    text = 'DOUBLE K.O.!';
  } else if (f1.hp <= 0) {
    winner = f2;
  } else if (f2.hp <= 0) {
    winner = f1;
  } else if (world.timer <= 0) {
    // Time up: the healthier fighter takes the round; a tie replays it.
    text = 'TIME UP';
    if (f1.hp > f2.hp) winner = f1;
    else if (f2.hp > f1.hp) winner = f2;
  }
  if (winner) {
    winner.wins += 1;
    winner.state = 'win';
    winner.stateT = 0;
    const loser = winner === f1 ? f2 : f1;
    if (loser.state !== 'ko') {
      loser.state = 'down';
      loser.stateT = 0;
      loser.downT = 99999;
    }
  }
  world.roundWinner = winner;
  world.phase = 'roundEnd';
  world.phaseT = 0;
  showBanner(world, text, winner ? `${winner.def.name} takes round ${world.round}` : 'Nobody takes this round — again!', ROUND_END_FRAMES, text === 'K.O.!' || text === 'DOUBLE K.O.!' ? '#ff5340' : '#ffd76a');
  if (winner && winner.wins >= ROUNDS_TO_WIN) {
    world.matchWinner = winner;
  }
  return events | EVENT_ROUND_END;
}

/** The screen the renderer should paint for this phase. */
export function screenFor(world, paused) {
  if (paused) return 'paused';
  if (world.phase === 'title') return 'title';
  if (world.phase === 'matchEnd') return 'over';
  return 'play';
}

/** Where the fighters stand at the start of a round (used by the shot stager). */
export function roundStartX() {
  return [420, 860];
}

export { FIELD };
