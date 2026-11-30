// The stage: a night market at dusk, drawn fresh every frame from fixed geometry, so it
// is identical on every run and never fights the fighters for attention. The sky is warm
// and dark, the stalls sit low and dim, and the fighters — bright amber against teal —
// are the only saturated shapes at centre stage. Lanterns flicker on a slow sine of the
// match clock, which is deterministic inside a staged screenshot.

import { FIELD, PALETTE } from './config.js';

// Stars and windows are placed by a hash of their index, not by a random call, so the
// backdrop is the same on every machine and every run.
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const STARS = [];
for (let i = 0; i < 70; i += 1) {
  STARS.push({ x: hash01(i) * FIELD.width, y: hash01(i + 500) * 220, r: 0.6 + hash01(i + 900) * 1.4 });
}

const ROOFTOPS = [];
for (let i = 0; i < 9; i += 1) {
  ROOFTOPS.push({
    x: 30 + i * 140 + hash01(i + 40) * 40,
    w: 90 + hash01(i + 80) * 70,
    h: 60 + hash01(i + 120) * 90,
    lit: hash01(i + 160) > 0.4,
  });
}

function lanternString(ctx, x1, y1, x2, y2, t, seed) {
  const bulbs = 9;
  ctx.strokeStyle = 'rgba(30, 14, 24, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 24; i += 1) {
    const u = i / 24;
    const x = x1 + (x2 - x1) * u;
    const y = y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * 46;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (let i = 0; i < bulbs; i += 1) {
    const u = (i + 0.5) / bulbs;
    const x = x1 + (x2 - x1) * u;
    const y = y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * 46;
    const flicker = 0.82 + 0.18 * Math.sin(t * 2.2 + seed + i * 1.7);
    const r = 11 * flicker;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 3.2);
    glow.addColorStop(0, 'rgba(255, 157, 46, 0.55)');
    glow.addColorStop(1, 'rgba(255, 157, 46, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf7d';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(x - r * 0.5, y - r - 3, r, 3);
  }
}

function stall(ctx, x, side, t) {
  // A food stall: striped awning, a counter, hanging skewers or chilli strings, steam.
  const w = 190;
  const top = 430;
  ctx.fillStyle = '#241a16';
  ctx.fillRect(x, top + 60, w, 110);
  ctx.fillStyle = '#4a2f22';
  ctx.fillRect(x, top + 60, w, 8);
  // Awning: alternating warm stripes, slightly sagging.
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.stallRoof : PALETTE.stallAwning;
    ctx.beginPath();
    ctx.moveTo(x + (i * w) / 6, top);
    ctx.lineTo(x + ((i + 1) * w) / 6, top);
    ctx.lineTo(x + ((i + 1) * w) / 6 + 6, top + 34);
    ctx.lineTo(x + (i * w) / 6 + 6, top + 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x, top + 30, w + 6, 6);
  if (side === 'left') {
    // Skewers hanging in a row, and a grill glow.
    for (let i = 0; i < 5; i += 1) {
      const sx = x + 24 + i * 32;
      ctx.strokeStyle = '#d9d4c5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, top + 36);
      ctx.lineTo(sx, top + 66);
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      for (let j = 0; j < 3; j += 1) {
        ctx.beginPath();
        ctx.arc(sx, top + 44 + j * 8, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const glow = ctx.createRadialGradient(x + w / 2, top + 78, 4, x + w / 2, top + 78, 46);
    glow.addColorStop(0, 'rgba(255, 120, 40, 0.5)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, top + 40, w, 90);
  } else {
    // Chilli strings and stacked bowls.
    for (let i = 0; i < 4; i += 1) {
      const sx = x + 30 + i * 40;
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, top + 36);
      ctx.lineTo(sx, top + 70);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      for (let j = 0; j < 4; j += 1) {
        ctx.beginPath();
        ctx.ellipse(sx, top + 44 + j * 8, 3.4, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#e8dcc8';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + 40 + i * 52, top + 74, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Steam: two slow sine wisps above the counter.
  ctx.strokeStyle = 'rgba(255, 243, 221, 0.35)';
  ctx.lineWidth = 3;
  for (let k = 0; k < 2; k += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const u = i / 10;
      const sx = x + 50 + k * 80 + Math.sin(u * 5 + t * 1.4 + k * 2) * 7;
      const sy = top + 58 - u * 44;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
}

function bunting(ctx, y) {
  const flags = PALETTE.bunting;
  const n = 26;
  const span = FIELD.width / n;
  for (let i = 0; i < n; i += 1) {
    const x = i * span + span / 2;
    const sag = Math.sin((i / n) * Math.PI) * 26;
    ctx.fillStyle = flags[i % flags.length];
    ctx.beginPath();
    ctx.moveTo(x - 13, y + sag);
    ctx.lineTo(x + 13, y + sag);
    ctx.lineTo(x, y + sag + 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20, 10, 18, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.quadraticCurveTo(FIELD.width / 2, y + 52, FIELD.width, y);
  ctx.stroke();
}

/** Paint the night-market stage. `t` is the match clock in seconds. */
export function drawStage(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(0.85, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);

  ctx.fillStyle = 'rgba(255, 243, 221, 0.85)';
  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + s.x));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // A low harvest moon, half behind the rooftops.
  const moon = ctx.createRadialGradient(1060, 150, 10, 1060, 150, 120);
  moon.addColorStop(0, 'rgba(255, 233, 184, 0.9)');
  moon.addColorStop(0.4, 'rgba(255, 233, 184, 0.25)');
  moon.addColorStop(1, 'rgba(255, 233, 184, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(1060, 150, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(1060, 150, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214, 164, 92, 0.5)';
  ctx.beginPath();
  ctx.arc(1046, 138, 9, 0, Math.PI * 2);
  ctx.arc(1072, 162, 6, 0, Math.PI * 2);
  ctx.fill();

  // Rooftop skyline, dim so it never competes with the fighters.
  ctx.fillStyle = PALETTE.skyline;
  for (const r of ROOFTOPS) {
    ctx.fillRect(r.x, FIELD.groundY - 150 - r.h, r.w, r.h + 150);
    ctx.beginPath();
    ctx.moveTo(r.x - 6, FIELD.groundY - 150 - r.h);
    ctx.lineTo(r.x + r.w / 2, FIELD.groundY - 150 - r.h - 26);
    ctx.lineTo(r.x + r.w + 6, FIELD.groundY - 150 - r.h);
    ctx.closePath();
    ctx.fill();
    if (r.lit) {
      ctx.fillStyle = 'rgba(255, 190, 90, 0.75)';
      ctx.fillRect(r.x + r.w * 0.3, FIELD.groundY - 150 - r.h + 24, 12, 16);
      ctx.fillRect(r.x + r.w * 0.6, FIELD.groundY - 150 - r.h + 24, 12, 16);
      ctx.fillStyle = PALETTE.skyline;
    }
  }

  bunting(ctx, 26);
  lanternString(ctx, 90, 120, 560, 96, t, 0);
  lanternString(ctx, 720, 96, 1190, 120, t, 3.1);

  stall(ctx, 36, 'left', t);
  stall(ctx, 1054, 'right', t);

  // The ground: packed earth with a warm rim where the lantern light falls.
  const ground = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
  ground.addColorStop(0, '#4a3423');
  ground.addColorStop(0.25, PALETTE.ground);
  ground.addColorStop(1, '#241812');
  ctx.fillStyle = ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.strokeStyle = PALETTE.groundLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(87, 64, 46, 0.6)';
  for (let i = 0; i < 14; i += 1) {
    const x = hash01(i + 300) * FIELD.width;
    ctx.beginPath();
    ctx.ellipse(x, FIELD.groundY + 26 + hash01(i + 700) * 70, 26 + hash01(i + 900) * 30, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
