// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and match over.
//
// ?seed=N fixes the autopilot's luck. ?shot=start|play|clash|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, INPUT_BUFFER_FRAMES, STEP } from './config.js';
import { EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_SPECIAL } from './combat.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { EVENT_MATCH_END, EVENT_ROUND_END, createWorld, resetMatch, screenFor, stepWorld } from './world.js';
import { ensureAudio, playBell, playBlock, playHit, playJump, playKo, playSpecial, playWhoosh } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, world.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    ensureAudio();
    resetMatch(world);
    screen = SCREEN_PLAY;
    announce('Round 1. Bang Sate versus Mbok Sambal.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const winner = world.matchWinner;
    if (winner) {
      const line = `${winner.def.name} wins the match ${winner.wins} rounds to ${winner === world.fighters[0] ? world.fighters[1].wins : world.fighters[0].wins}.`;
      if (line !== best) {
        best = line;
        saveBest(best);
      }
      announce(`Match over. ${line}`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      ensureAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function playEvents(events) {
    if (events & EVENT_HIT) {
      const loser = world.fighters.find((f) => f.state === 'hit' || f.state === 'ko' || f.state === 'down');
      playHit(8);
      if (loser) announce(`${loser.def.name} takes a hit. ${Math.max(0, loser.hp)} health left.`);
    }
    if (events & EVENT_BLOCK) playBlock();
    if (events & EVENT_SPECIAL) playSpecial();
    if (events & EVENT_KO) playKo();
    if (events & EVENT_ROUND_END) playBell();
    if (events & EVENT_MATCH_END) endMatch();
  }

  function step() {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      input.tick();
      stepWorld(world, { move: 0, jump: false, block: false, attack: null }, { move: 0, jump: false, block: false, attack: null });
      return;
    }
    input.tick();
    const in1 = input.read(0, !world.fighters[0].onGround, INPUT_BUFFER_FRAMES);
    const in2 = input.read(1, !world.fighters[1].onGround, INPUT_BUFFER_FRAMES);
    const before1 = world.fighters[0].state;
    const before2 = world.fighters[1].state;
    const events = stepWorld(world, in1, in2);
    if (in1.attack || in2.attack) playWhoosh();
    if ((before1 === 'idle' || before1 === 'walk') && world.fighters[0].state === 'jump') playJump();
    if ((before2 === 'idle' || before2 === 'walk') && world.fighters[1].state === 'jump') playJump();
    playEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_OVER)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screenFor(world, screen === SCREEN_PAUSED), best);
  }

  // Leaving the tab pauses a running game rather than letting a round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Warung Brawl. Two players, one keyboard. Press Space to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
