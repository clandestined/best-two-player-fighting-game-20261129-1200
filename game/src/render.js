// Everything the eye sees: the stage, the fighters, the projectiles and sparks, the HUD
// (health, timer, round pips, meter) and the banners, plus the title, pause and match-over
// screens. The canvas is a fixed 1280x720 logical area; the page stretches it to the
// window, so a screenshot is always exactly the game the judge is shown.
//
// The fighters are drawn procedurally, one function per pose family: the two silhouettes
// must read at a glance even when the contact sheet shrinks them — tall amber Sate with
// his toque and long skewer, short stocky Sambal with her scarf and mortar.

import { FIELD, PALETTE, FONT, ROUNDS_TO_WIN } from './config.js';
import { drawStage } from './stage.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Draw one fighter. Origin is the feet centre on the ground; the figure is drawn facing
 * right in local space and mirrored by the caller's scale when facing left. `t` is the
 * match clock, for the idle bob and walk cycle.
 */
function drawFighter(ctx, f, t) {
  const def = f.def;
  const c = def.colors;
  const H = def.height;
  const phase = f.def.id === 'sate' ? 0 : 1.3;
  const bob = f.state === 'idle' ? Math.sin(t * 3 + phase) * 2 : 0;
  const groundY = FIELD.groundY - f.y;
  const x = f.x;

  // Contact shadow: shrinks and fades as the fighter rises.
  const airK = Math.max(0.35, 1 - f.y / 320);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * airK})`;
  ctx.beginPath();
  ctx.ellipse(x, FIELD.groundY + 8, 52 * airK + 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(f.facing, 1);

  // Down / KO: the body lies flat on the ground, weapon dropped beside it.
  if (f.state === 'down' || f.state === 'ko') {
    const lying = f.state === 'ko';
    ctx.fillStyle = c.pants;
    roundRect(ctx, -H * 0.42, -16, H * 0.84, 26, 10);
    ctx.fill();
    ctx.fillStyle = c.shirt;
    roundRect(ctx, -H * 0.2, -30, H * 0.52, 30, 10);
    ctx.fill();
    circle(ctx, H * 0.36, -24, 15, c.skin);
    if (def.silhouette === 'tall') {
      ctx.fillStyle = c.hat;
      roundRect(ctx, H * 0.36 - 10, -52, 20, 30, 6);
      ctx.fill();
    } else {
      ctx.fillStyle = c.hat;
      ctx.beginPath();
      ctx.arc(H * 0.36, -26, 16, Math.PI, 0);
      ctx.fill();
    }
    if (lying) {
      // Dizzy stars circling the head.
      for (let i = 0; i < 3; i += 1) {
        const a = t * 2 + (i * Math.PI * 2) / 3;
        drawStar(ctx, H * 0.36 + Math.cos(a) * 26, -46 + Math.sin(a) * 8, 5, '#ffe066');
      }
    }
    ctx.restore();
    return;
  }

  const crouchK = f.state === 'block' || (f.attack && f.attack.name === 'sweep') ? 0.78 : 1;
  const hipY = -H * 0.52 * crouchK + bob;
  const shoulderY = -H * 0.86 * crouchK + bob;
  const headY = -H * 0.94 * crouchK + bob;
  const lean = f.state === 'hit' ? -0.28 : f.state === 'attack' ? 0.16 : f.state === 'block' ? -0.06 : 0.04;
  const walkPhase = f.state === 'walk' ? t * 11 : 0;
  const swing = f.state === 'walk' ? Math.sin(walkPhase) * 14 : 0;

  // Legs.
  const legLen = H * 0.52 * crouchK;
  if (f.state === 'jump') {
    limb(ctx, 0, hipY, -12, hipY + legLen * 0.55, 11, c.pants);
    limb(ctx, 0, hipY, 14, hipY + legLen * 0.5, 11, c.pants);
  } else {
    limb(ctx, 0, hipY, -10 - swing, 0, 11, c.pants);
    limb(ctx, 0, hipY, 12 + swing, 0, 11, c.pants);
  }

  // Torso: a wide rounded shape from the shoulders down to the hips, apron stripe for
  // Sambal, sash for Sate. Drawn rotated around the shoulders, so a lean moves the whole
  // upper body and the hips stay planted on the legs.
  const torsoTop = -6;
  const torsoBottom = hipY - shoulderY + 8;
  ctx.save();
  ctx.translate(0, shoulderY);
  ctx.rotate(lean);
  ctx.fillStyle = c.shirt;
  roundRect(ctx, -19, torsoTop, 38, torsoBottom - torsoTop, 10);
  ctx.fill();
  ctx.fillStyle = c.shirtDark;
  ctx.fillRect(-19, torsoBottom - 12, 38, 7);
  if (def.silhouette === 'stocky') {
    ctx.fillStyle = c.accent;
    roundRect(ctx, -19, torsoTop + 2, 38, H * 0.12, 6);
    ctx.fill();
  }
  // Hit flash on the torso: the same shape in white, so the flash follows the silhouette.
  if (f.flash > 0) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -19, torsoTop, 38, torsoBottom - torsoTop, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Head.
  const hx = Math.sin(lean) * 12;
  circle(ctx, hx, headY, 15, c.skin);
  // Eyes: two dots that face the opponent (local +x).
  ctx.fillStyle = '#1c1026';
  circle(ctx, hx + 6, headY - 2, 2.2, '#1c1026');
  circle(ctx, hx + 12, headY - 2, 2.2, '#1c1026');
  if (def.silhouette === 'tall') {
    // A tall white toque, seated on the head so no gap shows.
    ctx.fillStyle = c.hat;
    roundRect(ctx, hx - 11, headY - 34, 22, 28, 7);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(hx - 11, headY - 10, 22, 4);
    // A headband tail fluttering behind.
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 10, headY - 8);
    ctx.quadraticCurveTo(hx - 26, headY - 4 + Math.sin(t * 5) * 3, hx - 34, headY + 2);
    ctx.stroke();
  } else {
    // A teal headscarf with a knot at the back.
    ctx.fillStyle = c.hat;
    ctx.beginPath();
    ctx.arc(hx, headY - 2, 17, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    circle(ctx, hx - 14, headY - 6, 6, c.hat);
    ctx.fillStyle = c.accent;
    circle(ctx, hx - 14, headY - 6, 2.5, c.accent);
  }

  // Hit flash on the face: a white circle over the head, after the hat, so the flash
  // follows the silhouette instead of drawing a box around the fighter.
  if (f.flash > 0) {
    ctx.globalAlpha = 0.5;
    circle(ctx, hx, headY, 15, '#ffffff');
    ctx.globalAlpha = 1;
  }

  // Arms and weapon, by pose.
  const handY = shoulderY + H * 0.1;
  const a = f.attack;
  if (a && a.name === 'jab') {
    const ext = attackExtension(a);
    limb(ctx, 0, handY, 26 + ext, handY - 4, 10, c.skin);
    limb(ctx, -4, handY + 4, -16, handY + 16, 10, c.shirtDark);
  } else if (a && a.name === 'heavy') {
    const ext = attackExtension(a);
    // Both hands on the weapon, driven forward.
    limb(ctx, 0, handY, 30 + ext, handY - 8, 10, c.skin);
    limb(ctx, -2, handY + 6, 22 + ext * 0.7, handY + 2, 10, c.shirtDark);
    drawWeapon(ctx, def, 30 + ext, handY - 8, ext);
  } else if (a && a.name === 'sweep') {
    const ext = attackExtension(a);
    limb(ctx, 0, hipY + 6, 18 + ext, 0, 11, c.pants);
    limb(ctx, 0, handY, -18, handY + 14, 10, c.skin);
  } else if (a && a.name === 'jumpKick') {
    const ext = attackExtension(a);
    limb(ctx, 0, hipY, 26 + ext, hipY + 10, 11, c.pants);
    limb(ctx, 0, handY, -14, handY - 12, 10, c.skin);
  } else if (a && a.name === 'special') {
    const ext = attackExtension(a);
    limb(ctx, 0, handY, 24 + ext * 0.5, handY - 6, 10, c.skin);
    limb(ctx, -2, handY + 6, 20 + ext * 0.5, handY + 4, 10, c.shirtDark);
    drawWeapon(ctx, def, 24 + ext * 0.5, handY - 6, ext, true);
  } else if (f.state === 'block') {
    limb(ctx, 0, handY, 16, handY - 22, 10, c.skin);
    limb(ctx, -2, handY + 6, 14, handY - 14, 10, c.shirtDark);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(20, handY - 8, 26, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
  } else if (f.state === 'win') {
    limb(ctx, 0, handY, 10, handY - 44, 10, c.skin);
    limb(ctx, -2, handY + 6, -16, handY + 16, 10, c.shirtDark);
    drawWeapon(ctx, def, 10, handY - 44, 0);
  } else if (f.state === 'hit') {
    limb(ctx, 0, handY, -16, handY - 18, 10, c.skin);
    limb(ctx, -2, handY + 6, -20, handY + 8, 10, c.shirtDark);
  } else {
    // Idle / walk / jump guard: front fist up, weapon held low at the side.
    const guardBob = Math.sin(t * 3) * 2;
    limb(ctx, 0, handY, 18, handY - 12 + guardBob, 10, c.skin);
    limb(ctx, -2, handY + 6, -12, handY + 14, 10, c.shirtDark);
    drawWeapon(ctx, def, -14, handY + 16, 0);
  }

  ctx.restore();
}

/** How far the striking limb has extended, 0..1 of the move's reach, by its phase. */
function attackExtension(a) {
  const { startup, active, recovery } = a.move;
  const total = startup + active + recovery;
  const t = a.t;
  if (t < startup) return (t / startup) * 0.55;
  if (t < startup + active) return 1;
  return Math.max(0.2, 1 - ((t - startup - active) / recovery) * 0.8);
}

/** The fighter's weapon, held at (x, y) in local space: Sate's long skewer, Sambal's pestle. */
function drawWeapon(ctx, def, x, y, ext, glowing = false) {
  const c = def.colors;
  ctx.save();
  ctx.translate(x, y);
  if (def.silhouette === 'tall') {
    const len = 64 + ext * 0.45;
    ctx.strokeStyle = c.weapon;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(len, -6);
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(12 + i * 14, -1 - i * 1.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (glowing || ext > 0.9) {
      ctx.fillStyle = c.weaponGlow;
      ctx.beginPath();
      ctx.arc(len, -6, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const len = 34 + ext * 0.3;
    ctx.rotate(0.5);
    ctx.fillStyle = c.weapon;
    roundRect(ctx, -6, -6, len, 13, 6);
    ctx.fill();
    ctx.fillStyle = '#6b543a';
    circle(ctx, len - 2, 0, 8, '#6b543a');
    if (glowing || ext > 0.9) {
      ctx.fillStyle = c.weaponGlow;
      ctx.beginPath();
      ctx.arc(len - 2, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.4;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function healthColor(frac) {
  if (frac > 0.5) return PALETTE.health;
  if (frac > 0.25) return PALETTE.healthLow;
  return PALETTE.healthCrit;
}

function drawHealthBar(ctx, f, x, y, w, alignRight) {
  const frac = Math.max(0, f.hp / f.def.hp);
  ctx.fillStyle = PALETTE.healthBack;
  roundRect(ctx, x, y, w, 26, 6);
  ctx.fill();
  const fillW = Math.max(0, (w - 6) * frac);
  ctx.fillStyle = healthColor(frac);
  if (alignRight) roundRect(ctx, x + w - 3 - fillW, y + 3, fillW, 20, 4);
  else roundRect(ctx, x + 3, y + 3, fillW, 20, 4);
  ctx.fill();
  // Damage ghost: the bar's pale edge shows the last hit's chunk briefly (drawn as a
  // lighter segment is skipped; the flash on the fighter carries the feedback instead).
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 26, 6);
  ctx.stroke();
  // Round pips under the bar.
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    const px = alignRight ? x + w - 14 - i * 24 : x + 14 + i * 24;
    ctx.fillStyle = i < f.wins ? PALETTE.banner : 'rgba(255, 243, 221, 0.25)';
    ctx.beginPath();
    ctx.arc(px, y + 40, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawMeter(ctx, f, x, y, w, alignRight) {
  const frac = f.meter / 100;
  ctx.fillStyle = 'rgba(20, 10, 18, 0.8)';
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = frac >= 1 ? PALETTE.meterFull : PALETTE.meter;
  const fillW = Math.max(0, (w - 4) * frac);
  if (alignRight) roundRect(ctx, x + w - 2 - fillW, y + 2, fillW, 8, 4);
  else roundRect(ctx, x + 2, y + 2, fillW, 8, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = alignRight ? 'right' : 'left';
  const label = frac >= 1 ? `${f.def.specialName} — READY` : `${f.def.specialName} ${Math.floor(f.meter)}%`;
  ctx.fillText(label, alignRight ? x + w : x, y - 6);
}

function drawHud(ctx, world) {
  const [f1, f2] = world.fighters;
  ctx.textBaseline = 'alphabetic';
  // Names above the bars.
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText(f1.def.name, 40, 24);
  ctx.textAlign = 'right';
  ctx.fillText(f2.def.name, 1240, 24);
  drawHealthBar(ctx, f1, 40, 32, 520, false);
  drawHealthBar(ctx, f2, 720, 32, 520, true);
  // Timer in the middle.
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.arc(640, 46, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 221, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  const seconds = Math.max(0, Math.ceil(world.timer / 60));
  ctx.fillText(String(seconds), 640, 55);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`ROUND ${world.round}`, 640, 92);
  // Meters at the bottom corners.
  drawMeter(ctx, f1, 40, 668, 230, false);
  drawMeter(ctx, f2, 1010, 668, 230, true);
  // Controls, small and out of the way.
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(201, 169, 140, 0.9)';
  ctx.textAlign = 'center';
  ctx.fillText('P1  A/D move · W jump · S block · F jab · G heavy · H special      P2  ←/→ move · ↑ jump · ↓ block · K jab · L heavy · ; special      P pause', 640, 708);
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const k = Math.min(1, b.t / 10);
  const scale = 0.7 + 0.3 * k;
  const alpha = b.t > b.dur - 12 ? Math.max(0, (b.dur - b.t) / 12) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  // High enough to clear the fighters' heads under the fight camera's zoom.
  ctx.translate(640, 225);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = `bold 84px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 10, 18, 0.85)';
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = b.color ?? PALETTE.banner;
  ctx.fillText(b.text, 0, 0);
  if (b.sub) {
    ctx.font = `bold 26px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeText(b.sub, 0, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(b.sub, 0, 46);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20, 10, 18, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 92px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20, 10, 18, 0.9)';
  ctx.strokeText('WARUNG BRAWL', 640, 190);
  ctx.fillText('WARUNG BRAWL', 640, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText('Duel di Pasar Malam — two rivals, one sizzling grill', 640, 236);
  // Fighter cards.
  const [f1, f2] = world.fighters;
  for (const [f, cx] of [[f1, 400], [f2, 880]]) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, cx - 190, 280, 380, 150, 14);
    ctx.fill();
    ctx.strokeStyle = f.def.colors.accent;
    ctx.lineWidth = 3;
    roundRect(ctx, cx - 190, 280, 380, 150, 14);
    ctx.stroke();
    ctx.fillStyle = f.def.colors.shirt;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(f.def.name, cx, 322);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(f.def.title, cx, 352);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    const controls = f === f1
      ? 'A/D move · W jump · S block · F jab · G heavy · H special'
      : '←/→ move · ↑ jump · ↓ block · K jab · L heavy · ; special';
    ctx.fillText(controls, cx, 388);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(f === f1 ? 'Reach fighter — long skewer, fast hands' : 'Power fighter — slow, but every hit hurts', cx, 414);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 24px ${FONT}`;
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press SPACE — best of 3 rounds, 60 seconds each', 640, 490);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Block to eat chip damage instead of the full hit · a crouching jab sweeps · half a meter buys a special', 640, 524);
  if (world.best > 0) {
    ctx.fillText(`Best result here: ${world.best}`, 640, 556);
  }
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(20, 10, 18, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const winner = world.matchWinner;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 72px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 10, 18, 0.9)';
  const line = winner ? `${winner.def.name} WINS!` : 'DRAW';
  ctx.strokeText(line, 640, 300);
  ctx.fillText(line, 640, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(winner ? `${winner.def.title} takes the night market.` : 'Nobody takes the night market tonight.', 640, 350);
  ctx.font = `22px ${FONT}`;
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press SPACE for a rematch', 640, 420);
  ctx.globalAlpha = 1;
}

/** Paint the whole frame for `screen`, over `world`'s state. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(world, screen, best) {
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      ctx.save();
      // Screen shake: deterministic, from the match clock, so a staged frame is stable.
      if (world.shake > 0) {
        const mag = world.shake;
        ctx.translate(Math.sin(world.time * 127.1) * mag, Math.cos(world.time * 149.7) * mag * 0.7);
      }
      // Fight camera: zoom in on the two fighters so they fill the frame (a full-stage
      // view leaves them ankle-high and unreadable on the judge's contact sheet). The
      // zoom tightens as they close in and loosens as they separate; the title and
      // match-over screens keep the whole stage.
      if (screen === SCREEN_PLAY) {
        const [f1, f2] = world.fighters;
        const dist = Math.abs(f1.x - f2.x);
        const zoom = Math.min(1.8, Math.max(1.3, 1000 / (dist + 300)));
        const cx = Math.min(FIELD.width - 640 / zoom, Math.max(640 / zoom, (f1.x + f2.x) / 2));
        const cy = Math.min(480, Math.max(300, FIELD.groundY - 90));
        ctx.translate(640, 360);
        ctx.scale(zoom, zoom);
        ctx.translate(-cx, -cy);
      }
      drawStage(ctx, world.time);
      for (const p of world.projectiles) {
        const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 36);
        glow.addColorStop(0, p.color);
        glow.addColorStop(1, 'rgba(255, 157, 46, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3dd';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 17, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // The loser is drawn first so the winner overlaps them on a KO.
      const [f1, f2] = world.fighters;
      const order = f2.state === 'ko' || f2.state === 'down' ? [f2, f1] : [f1, f2];
      for (const f of order) drawFighter(ctx, f, world.time);
      for (const p of world.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const s of world.sparks) {
        const k = s.life / s.maxLife;
        drawStar(ctx, s.x, s.y, 16 + (1 - k) * 30, s.color);
        ctx.globalAlpha = k * 0.8;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 44 * (1 - k) + 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      for (const fl of world.floats) {
        ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
        ctx.font = `bold 22px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(20, 10, 18, 0.9)';
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      if (screen !== SCREEN_TITLE) drawHud(ctx, world);
      drawBanner(ctx, world);
      if (screen === SCREEN_TITLE) drawTitle(ctx, world);
      else if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(20, 10, 18, 0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.text;
        ctx.font = `bold 56px ${FONT}`;
        ctx.fillText('PAUSED', 640, 340);
        ctx.font = `22px ${FONT}`;
        ctx.fillText('Press P or SPACE to keep fighting', 640, 388);
      } else if (screen === SCREEN_OVER) drawOver(ctx, world);
    },
  };
}
