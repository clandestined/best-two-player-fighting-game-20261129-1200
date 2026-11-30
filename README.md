# Warung Brawl — Duel di Pasar Malam

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/clandestined/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/clandestined/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun)

A two-player fighting game, built for the [make.fun](https://make.fun) bounty
**[best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)**.
It runs in a desktop browser from static files, with no network requests, and is
played by two players on one keyboard.

## The game

Two rival night-market stall owners settle it under the lanterns: **Bang Sate**,
tall and lean with a long skewer, against **Mbok Sambal**, short and stocky with
a mortar and pestle. Best of 3 rounds, 60 seconds each, on a dusk market stage
with string lanterns, food stalls and bunting.

- **Reach vs power.** Sate's heavy skewer thrust reaches a third of the stage;
  Sambal's mortar slam is slower but hits harder and knocks him down.
- **Real fighting-game rules.** Every move has startup, active and recovery frames,
  so a whiffed heavy is punishable. Blocking eats chip damage instead of the full
  hit. A crouching jab sweeps (and only catches a grounded opponent). A jump kick
  punishes anyone who jumps in carelessly.
- **Meter and specials.** Hits build meter; half a bar buys a special — Sate's
  *Api Membara* fire wave, Sambal's *Ledakan Sambal* chili blast.
- **Feel.** Hits freeze the action for a few frames, throw sparks and floating
  damage numbers, and shake the screen; a knockout freezes on a big red K.O.
  banner while the loser stays down. Synthesised WebAudio sounds, no audio files.

## Controls

| | Move | Jump | Block | Jab | Heavy | Special |
|---|---|---|---|---|---|---|
| **P1 — Bang Sate** | A / D | W | S | F | G | H |
| **P2 — Mbok Sambal** | ← / → | ↑ | ↓ | K | L | ; |

Crouch + jab is a sweep; jab in the air is a jump kick. P or Esc pauses.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Files

- `game/` — the playable game as static files (`index.html` + ES modules in `src/`,
  one job per file: config, random, input, fighters, combat, audio, stage, render,
  shots, world, main).
- `screenshots/` — 4 renders of the game's own code (cover first): a heavy hit
  landing, the title screen, a special mid-flight, and a knockout.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `shots.json` — the four screenshot scenes (`?shot=` + seed), reproducible.
