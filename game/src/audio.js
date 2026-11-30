// Synthesised sound effects: no audio files, everything is built with WebAudio oscillators
// and filtered noise, so the game stays silent-file-free and loads nothing. The context is
// created lazily on the first key or pointer gesture (browsers block audio before one), and
// every function is a no-op until then — headless screenshot runs never touch audio at all.

let ctx = null;
let noiseBuf = null;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain, filterFreq, type = 'lowpass') {
  if (!ctx || !noiseBuf) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** A landing hit: low thock plus a noise smack, heavier when the damage is. */
export function playHit(dmg) {
  const heavy = dmg >= 10;
  tone(heavy ? 130 : 170, heavy ? 0.16 : 0.1, 'sine', heavy ? 0.5 : 0.35, 55);
  noise(heavy ? 0.14 : 0.08, heavy ? 0.4 : 0.25, heavy ? 900 : 1400);
}

/** A blocked hit: a bright metallic clink, no thud. */
export function playBlock() {
  tone(1250, 0.07, 'square', 0.12);
  tone(1900, 0.05, 'square', 0.07);
}

/** A swing that hits nothing: a short airy whoosh. */
export function playWhoosh() {
  noise(0.12, 0.16, 2400, 'bandpass');
}

/** A jump: a quick rising blip. */
export function playJump() {
  tone(280, 0.12, 'sine', 0.12, 520);
}

/** A special projectile leaving the hand: a sizzle that rises into a crackle. */
export function playSpecial() {
  noise(0.3, 0.3, 3000, 'highpass');
  tone(220, 0.28, 'sawtooth', 0.1, 660);
}

/** The round bell: two warm strikes. */
export function playBell() {
  tone(880, 0.5, 'sine', 0.25);
  tone(1320, 0.4, 'sine', 0.12);
  setTimeout(() => tone(880, 0.5, 'sine', 0.2), 180);
}

/** A knockout: a deep boom under a burst of noise. */
export function playKo() {
  tone(90, 0.6, 'sine', 0.6, 35);
  noise(0.5, 0.5, 500);
  tone(55, 0.7, 'triangle', 0.4, 30);
}
