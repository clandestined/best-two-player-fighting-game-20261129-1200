// Keyboard input for two players on one keyboard, plus the one-shot presses (start,
// restart, pause) queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.
//
// P1 — Bang Sate: A/D move, W jump, S block, F jab, G heavy skewer, H special (fire wave).
// P2 — Mbok Sambal: arrows move/jump/block, K jab, L heavy mortar slam, ; special (chili blast).
// A jab pressed while crouched is a sweep; a jab pressed in the air is a jump kick.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_KEYS = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  up: new Set(['KeyW']),
  down: new Set(['KeyS']),
  jab: new Set(['KeyF']),
  heavy: new Set(['KeyG']),
  special: new Set(['KeyH']),
};
const P2_KEYS = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  up: new Set(['ArrowUp']),
  down: new Set(['ArrowDown']),
  jab: new Set(['KeyK']),
  heavy: new Set(['KeyL']),
  special: new Set(['Semicolon']),
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function blankPad() {
  return { left: false, right: false, up: false, down: false, jab: false, heavy: false, special: false };
}

export function createInput(target) {
  const pads = [blankPad(), blankPad()];
  // Buffered attack presses: { action, at } where `at` is the step counter when pressed.
  // Combat consumes a press while it is younger than INPUT_BUFFER_FRAMES steps.
  const presses = [[], []];
  let step = 0;
  let actions = 0;

  function match(keys, code) {
    if (keys.left.has(code)) return 'left';
    if (keys.right.has(code)) return 'right';
    if (keys.up.has(code)) return 'up';
    if (keys.down.has(code)) return 'down';
    if (keys.jab.has(code)) return 'jab';
    if (keys.heavy.has(code)) return 'heavy';
    if (keys.special.has(code)) return 'special';
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const slot = match(P1_KEYS, event.code) !== null ? 0 : match(P2_KEYS, event.code) !== null ? 1 : -1;
    if (slot >= 0) {
      const action = match(slot === 0 ? P1_KEYS : P2_KEYS, event.code);
      const pad = pads[slot];
      if (action === 'jab' || action === 'heavy' || action === 'special') {
        if (!event.repeat) presses[slot].push({ action, at: step });
      } else {
        pad[action] = true;
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    for (let slot = 0; slot < 2; slot += 1) {
      const action = match(slot === 0 ? P1_KEYS : P2_KEYS, event.code);
      if (action !== null && action !== 'jab' && action !== 'heavy' && action !== 'special') pads[slot][action] = false;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    pads[0] = blankPad();
    pads[1] = blankPad();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Advance the step counter the press buffer ages against; call once per fixed step. */
    tick() {
      step += 1;
    },
    /**
     * The per-step input for one player: -1/0/1 movement, jump/block holds, and at most one
     * buffered attack ('jab' | 'heavy' | 'sweep' | 'special'), oldest first. A jab while
     * crouched becomes a sweep; a jab in the air is read as a jump kick by combat.
     */
    read(slot, airborne, bufferFrames) {
      const pad = pads[slot];
      const queue = presses[slot];
      let attack = null;
      while (queue.length > 0) {
        const press = queue[0];
        if (step - press.at > bufferFrames) {
          queue.shift();
          continue;
        }
        attack = press.action;
        queue.shift();
        break;
      }
      if (attack === 'jab' && pad.down && !airborne) attack = 'sweep';
      return {
        move: (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
        jump: pad.up,
        block: pad.down,
        attack,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
