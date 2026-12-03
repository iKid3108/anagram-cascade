# Anagram Cascade

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/iKid3108/anagram-cascade/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/iKid3108/anagram-cascade/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A falling-letters word game for make.fun's "Build a Word Game People Want to Play" bounty.

## The game

Letters fall one at a time into a 7×12 grid. You steer each letter left or
right before it lands. When a row spells a dictionary word — 3 to 7 letters,
left to right — the word clears with a flash and you score. The letters above
fall down, and every new word they form clears too, with a bigger combo.
The fall gets faster every level, and the game ends when the stack reaches
the top.

It is Tetris played with spelling: you are not matching colours, you are
building words out of falling letters, and every word you finish makes room
to breathe.

## Controls

- **← / →** move the falling letter
- **↓** drop faster · **Space** hard drop
- **P** pause · **R** restart
- On-screen buttons under the grid work with mouse and touch.

## Files

- `game/index.html` — the page; `game/style.css` — the look
- `game/src/main.js` — game state, falling letters, clears and cascades
- `game/src/words.js` — the dictionary and the word-finder
- `game/src/render.js` — drawing the grid, HUD and popups
- `game/src/input.js` — keyboard and on-screen buttons
- `game/data/words.json` — the bundled English word list (no network)
- `main.ts` — copies `game/` and `screenshots/` to the output dir and
  writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the house dossier library, unchanged

## Screenshots

The three screenshots in `screenshots/` are real renders of this code in a
browser. Two demo hooks seed fixed boards for the camera (documented here,
not cheats — the game itself never uses them):

- `?demo=playing` — a mid-game board with a word clearing
- `?demo=gameover` — the game-over screen with final stats

Serve the game locally with any static server, e.g.
`python3 -m http.server 8080 --directory game/`, then open
http://localhost:8080.
