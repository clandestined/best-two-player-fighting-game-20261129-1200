// The fight itself: movement, jumps, attacks, hit resolution, blocking, meter, projectiles
// and knockdown. It knows nothing about screens or banners — world.js owns the match flow
// and calls this once per fixed step while the round is live.
//
// The rules it enforces, in the order a player feels them:
// - every move has startup, active and recovery frames: a whiffed heavy is punishable;
// - a hit freezes both fighters (hitstop) and throws sparks, so hits land with weight;
// - holding block eats chip damage and blockstun instead of the full hit;
// - a sweep only hits a grounded opponent and knocks them down;
// - meter builds on dealing and taking hits; a full half-bar buys a special projectile.

import { FIELD, STEP, HITSTOP, KNOCKBACK_PER_DAMAGE, HITSTUN_PER_DAMAGE, BLOCKSTUN_FRAMES, CHIP_DAMAGE, SWEEP_CHIP_DAMAGE } from './config.js';
import { attackReach, bodyBox } from './fighters.js';
import { range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_SPECIAL = 8;
export const EVENT_JUMP = 16;

const GRAVITY = 2300;
const STAGE_MIN_X = 70;
const STAGE_MAX_X = FIELD.width - 70;

/** A hit spark: a star flash plus the particles it throws. */
export function spawnSpark(world, x, y, color, count) {
  world.sparks.push({ x, y, life: 8, maxLife: 8, color });
  for (let i = 0; i < count; i += 1) {
    const angle = range(world.rng, 0, Math.PI * 2);
    const speed = range(world.rng, 90, 420);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: range(world.rng, 12, 26),
      maxLife: 26,
      size: range(world.rng, 2, 5),
      color: i % 3 === 0 ? '#ffffff' : color,
      grav: 500,
    });
  }
}

function spawnFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, life: 42, maxLife: 42, color });
}

function chestY(f) {
  return FIELD.groundY - f.y - f.def.height * 0.62;
}

function startAttack(f, name) {
  const move = f.def.moves[name];
  f.state = 'attack';
  f.stateT = 0;
  f.attack = { name, move, t: 0, hitDone: false };
  f.attackUsed = name;
  f.vx = 0;
}

function resolveHit(world, attacker, defender, move, pointX) {
  const y = chestY(defender);
  if (defender.state === 'block' && defender.onGround) {
    // Blocked: chip damage, a blue spark, blockstun, no knockdown, no meter for the attacker.
    // A special costs the blocker more chip (3), so turtling against a full meter bleeds.
    const chip = move.cost ? 3 : move.arc === 'low' ? SWEEP_CHIP_DAMAGE : CHIP_DAMAGE;
    defender.hp = Math.max(0, defender.hp - chip);
    defender.state = 'hit';
    defender.stateT = 0;
    defender.hitstun = BLOCKSTUN_FRAMES;
    defender.vx = move.kb * 0.45 * attacker.facing;
    defender.meter = Math.min(100, defender.meter + 2);
    spawnSpark(world, pointX, y, '#7dd3fc', 6);
    spawnFloat(world, defender.x, y - 46, `BLOCK`, '#7dd3fc');
    if (defender.hp <= 0) return finishKnockout(world, attacker, defender);
    return EVENT_BLOCK;
  }
  defender.hp = Math.max(0, defender.hp - move.dmg);
  defender.flash = 6;
  defender.vx = move.kb * attacker.facing;
  defender.meter = Math.min(100, defender.meter + 3);
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  world.hitstop = HITSTOP[move.hitstop] ?? HITSTOP.light;
  world.shake = Math.min(14, 4 + move.dmg);
  spawnSpark(world, pointX, y, '#ffe066', move.hitstop === 'heavy' ? 20 : 12);
  spawnFloat(world, defender.x, y - 46, `-${move.dmg}`, '#ffe066');
  if (move.knockdown && defender.onGround) {
    defender.state = 'down';
    defender.stateT = 0;
    defender.downT = 46;
    defender.vy = 0;
  } else {
    defender.state = 'hit';
    defender.stateT = 0;
    defender.hitstun = Math.round(10 + move.dmg * HITSTUN_PER_DAMAGE);
  }
  if (defender.hp <= 0) return finishKnockout(world, attacker, defender) | EVENT_HIT;
  return EVENT_HIT;
}

function finishKnockout(world, attacker, defender) {
  defender.hp = 0;
  defender.state = 'ko';
  defender.stateT = 0;
  defender.vx = 0;
  world.hitstop = HITSTOP.ko;
  world.shake = 16;
  spawnSpark(world, defender.x, chestY(defender), '#ff5340', 28);
  return EVENT_KO;
}

/** Does `attacker`'s active move reach `defender` right now? */
function moveConnects(attacker, defender, move) {
  const reach = attackReach(attacker, move);
  const [left, right] = bodyBox(defender);
  const lo = Math.min(reach, attacker.x);
  const hi = Math.max(reach, attacker.x);
  if (hi < left - 4 || lo > right + 4) return false;
  // A sweep only catches a grounded opponent; a jump kick only catches one near the ground.
  if (move.arc === 'low' && defender.y > 20) return false;
  if (attacker.attack.name === 'jumpKick' && Math.abs(attacker.y - defender.y) > 100) return false;
  if (move.arc === 'mid' && attacker.attack.name !== 'jumpKick' && defender.y > 70) return false;
  return true;
}

function stepFighter(world, f, foe, input) {
  f.stateT += 1;
  if (f.flash > 0) f.flash -= 1;

  if (f.state === 'ko' || f.state === 'win') {
    f.vx *= 0.8;
    f.x += f.vx * STEP;
    f.x = Math.min(STAGE_MAX_X, Math.max(STAGE_MIN_X, f.x));
    return 0;
  }
  if (f.state === 'down') {
    if (f.stateT >= f.downT) {
      f.state = 'idle';
      f.stateT = 0;
    }
    return 0;
  }
  if (f.state === 'hit') {
    f.x += f.vx * STEP;
    f.vx *= 0.82;
    if (f.stateT >= (f.hitstun ?? 12)) {
      f.state = 'idle';
      f.stateT = 0;
      f.vx = 0;
    }
    f.x = Math.min(STAGE_MAX_X, Math.max(STAGE_MIN_X, f.x));
    return 0;
  }

  // Face the opponent whenever free to act.
  if (f.state !== 'attack') f.facing = foe.x >= f.x ? 1 : -1;

  if (f.state === 'attack') {
    const a = f.attack;
    a.t += 1;
    const { startup, active, recovery } = a.move;
    // A special's hit is its projectile, not the swing: no melee test for it.
    if (a.name !== 'special' && !a.hitDone && a.t >= startup && a.t < startup + active) {
      if (moveConnects(f, foe, a.move)) {
        a.hitDone = true;
        const pointX = (f.x + foe.x) / 2;
        return resolveHit(world, f, foe, a.move, pointX);
      }
    }
    if (a.t >= startup + active + recovery) {
      f.state = f.onGround ? 'idle' : 'jump';
      f.stateT = 0;
      f.attack = null;
    }
    // Attacks root the fighter, except a jump kick keeps its air momentum and still falls.
    if (f.onGround) {
      f.vx = 0;
    } else {
      f.vy += GRAVITY * STEP;
      f.y += f.vy * STEP;
      f.x += f.vx * STEP;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.onGround = true;
      }
      f.x = Math.min(STAGE_MAX_X, Math.max(STAGE_MIN_X, f.x));
    }
    return 0;
  }

  // Free to act: block, jump, walk, crouch, or start an attack.
  f.blocking = false;
  if (input.block && f.onGround) {
    f.state = 'block';
    f.blocking = true;
    f.vx = 0;
  } else if (input.jump && f.onGround) {
    f.vy = f.def.jumpVel;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
  } else if (input.move !== 0 && f.onGround) {
    f.state = 'walk';
    f.x += input.move * f.def.walk * STEP;
  } else if (f.onGround) {
    // Holding down is the block (a crouch-block); there is no separate crouch state.
    f.state = 'idle';
  }

  if (input.attack) {
    if (input.attack === 'special') {
      const move = f.def.moves.special;
      if (f.meter >= move.cost && f.onGround) {
        f.meter -= move.cost;
        startAttack(f, 'special');
        world.projectiles.push({
          x: f.x + f.facing * (f.def.width / 2 + 14),
          y: chestY(f),
          vx: f.facing * move.projSpeed,
          owner: f,
          move,
          color: f.def.id === 'sate' ? '#ff9d2e' : '#ff6b4a',
          t: 0,
        });
        spawnSpark(world, f.x + f.facing * 60, chestY(f), f.def.colors.weaponGlow, 8);
        return EVENT_SPECIAL;
      }
    } else if (!f.onGround) {
      startAttack(f, 'jumpKick');
    } else {
      startAttack(f, input.attack);
    }
  }

  // Gravity and landing.
  if (!f.onGround) {
    f.vy += GRAVITY * STEP;
    f.y += f.vy * STEP;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.onGround = true;
      if (f.state === 'jump') {
        f.state = 'idle';
        f.stateT = 0;
      }
    }
    f.x += f.vx * STEP;
  }
  f.x = Math.min(STAGE_MAX_X, Math.max(STAGE_MIN_X, f.x));
  return 0;
}

function stepProjectiles(world) {
  let events = 0;
  for (let i = world.projectiles.length - 1; i >= 0; i -= 1) {
    const p = world.projectiles[i];
    p.t += 1;
    p.x += p.vx * STEP;
    // A short fire trail, so the projectile reads in a still frame.
    if (p.t % 2 === 0) {
      world.particles.push({
        x: p.x, y: p.y + range(world.rng, -8, 8),
        vx: -p.vx * 0.08, vy: range(world.rng, -20, 20),
        life: 14, maxLife: 14, size: 3, color: p.color, grav: 0,
      });
    }
    const foe = p.owner === world.fighters[0] ? world.fighters[1] : world.fighters[0];
    const [left, right] = bodyBox(foe);
    const inBand = p.y > FIELD.groundY - foe.def.height - 30 && p.y < FIELD.groundY + 10;
    if (foe.state !== 'ko' && p.x >= left - 6 && p.x <= right + 6 && inBand && foe.y < 80) {
      events |= resolveHit(world, p.owner, foe, p.move, p.x);
      world.projectiles.splice(i, 1);
      continue;
    }
    if (p.x < 20 || p.x > FIELD.width - 20) world.projectiles.splice(i, 1);
  }
  return events;
}

/** Keep the fighters from standing inside each other. */
function separate(f1, f2) {
  const [l1, r1] = bodyBox(f1);
  const [l2, r2] = bodyBox(f2);
  const overlap = Math.min(r1, r2) - Math.max(l1, l2);
  if (overlap <= 0) return;
  const push = overlap / 2 + 1;
  const dir = f1.x <= f2.x ? -1 : 1;
  f1.x = Math.min(STAGE_MAX_X, Math.max(STAGE_MIN_X, f1.x + dir * push));
  f2.x = Math.min(STAGE_MAX_X, Math.max(STAGE_MIN_X, f2.x - dir * push));
}

/** Advance the particles, sparks and floating numbers one step. */
export function stepEffects(world) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= 1;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += (p.grav ?? 0) * STEP;
    if (p.life <= 0 || p.y > FIELD.groundY + 30) world.particles.splice(i, 1);
  }
  for (let i = world.sparks.length - 1; i >= 0; i -= 1) {
    world.sparks[i].life -= 1;
    if (world.sparks[i].life <= 0) world.sparks.splice(i, 1);
  }
  for (let i = world.floats.length - 1; i >= 0; i -= 1) {
    const fl = world.floats[i];
    fl.life -= 1;
    fl.y -= 0.9;
    if (fl.life <= 0) world.floats.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 0.9);
}

/**
 * One fixed step of live fighting. Returns an event bitmask (EVENT_HIT etc.).
 * Hitstop freezes the fighters for a few frames — the sparks keep flying, so the hit
 * reads as a pause, not a stall.
 */
export function stepFight(world, input1, input2) {
  if (world.hitstop > 0) {
    world.hitstop -= 1;
    stepEffects(world);
    return 0;
  }
  const [f1, f2] = world.fighters;
  let events = 0;
  events |= stepFighter(world, f1, f2, input1);
  events |= stepFighter(world, f2, f1, input2);
  separate(f1, f2);
  events |= stepProjectiles(world);
  stepEffects(world);
  return events;
}
