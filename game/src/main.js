// main.js — Anagram Cascade: the game itself.
// Letters fall one at a time into a 7x12 grid. Steer each letter, land it,
// and any row that spells a dictionary word clears; the letters above fall
// and may spell more words (a cascade). The stack rising to the top ends
// the game. No network, no login, no model calls — everything is local.

import { loadDictionary, findWords, drawLetter, WILDCARD } from './words.js';
import { COLS, ROWS, buildBoard, paint, paintHud, showPopup, hidePopup, showScreen, paintFinal, showFloatScore } from './render.js';
import { bindInput } from './input.js';

const SPAWN_COL = 3;
const BASE_INTERVAL_MS = 900;
const LEVEL_STEP_MS = 40;
const MIN_INTERVAL_MS = 250;
const WORDS_PER_LEVEL = 5;
const WORDS_PER_WILDCARD = 5;
const MAX_STREAK_MULT = 5;
// Longest word is 7 letters, so a word can take at most 7 building drops.
// Allow one drop of slack: 8 drops without a clear ends the streak.
const STREAK_WINDOW = 8;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function emptyGrid() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function dropIntervalMs(level) {
  return Math.max(MIN_INTERVAL_MS, BASE_INTERVAL_MS - LEVEL_STEP_MS * (level - 1));
}

/**
 * Points for one word. Longer words pay progressively more (3 letters 30,
 * 7 letters 130), then the cascade depth and the streak multiplier apply.
 */
function wordPoints(length, depth, mult) {
  return (length * 10 + (length - 3) * 15) * depth * mult;
}

const game = {
  screen: 'title', // 'title' | 'playing' | 'paused' | 'over'
  grid: emptyGrid(),
  falling: null, // { row, col, letter }
  nextLetter: 'A',
  score: 0,
  combo: 1,
  bestCombo: 1,
  // Streak: consecutive words cleared. Building a word takes several
  // drops, so a non-clearing drop does not break it on its own — but go
  // STREAK_WINDOW drops without clearing a word and the streak resets.
  // The multiplier is the streak itself, capped at ×5.
  streak: 0,
  bestStreak: 0,
  dropsSinceClear: 0,
  // Wildcard: every 5th cleared word makes the next falling letter a ★.
  wordsSinceWildcard: 0,
  wildPending: false,
  wordsCleared: 0,
  bestWord: '',
  level: 1,
  resolving: false,
  dropTimer: 0,
  lastTick: 0,
};

function resetGame() {
  game.grid = emptyGrid();
  game.score = 0;
  game.combo = 1;
  game.bestCombo = 1;
  game.streak = 0;
  game.bestStreak = 0;
  game.dropsSinceClear = 0;
  game.wordsSinceWildcard = 0;
  game.wildPending = false;
  game.wordsCleared = 0;
  game.bestWord = '';
  game.level = 1;
  game.resolving = false;
  game.dropTimer = 0;
  game.nextLetter = drawLetter();
  spawnFalling();
  hidePopup();
  paintHud(game);
}

function spawnFalling() {
  // The stack reaching the top ends the game: no room to spawn.
  if (game.grid[0][SPAWN_COL] !== null) {
    endGame();
    return;
  }
  // A pending wildcard replaces the next letter to fall.
  if (game.wildPending) {
    game.nextLetter = WILDCARD;
    game.wildPending = false;
  }
  game.falling = { row: 0, col: SPAWN_COL, letter: game.nextLetter };
  game.nextLetter = drawLetter();
}

function canFall() {
  const f = game.falling;
  if (!f) return false;
  const below = f.row + 1;
  return below < ROWS && game.grid[below][f.col] === null;
}

function landFalling() {
  const f = game.falling;
  game.grid[f.row][f.col] = f.letter;
  game.falling = null;
  void resolveBoard();
}

async function resolveBoard() {
  game.resolving = true;
  let depth = 0;
  let clearedThisDrop = false;
  for (;;) {
    const words = findWords(game.grid);
    if (words.length === 0) break;
    depth++;
    clearedThisDrop = true;
    game.combo = depth;
    if (depth > game.bestCombo) game.bestCombo = depth;
    // The streak counts this drop once, on its first clear.
    if (depth === 1) {
      game.streak++;
      if (game.streak > game.bestStreak) game.bestStreak = game.streak;
    }
    const mult = Math.min(game.streak, MAX_STREAK_MULT);
    // Flash the words, then clear them.
    const flashCells = [];
    for (const w of words) {
      for (let i = 0; i < w.length; i++) flashCells.push({ row: w.row, col: w.col + i });
    }
    paint(game.grid, null, flashCells);
    const best = words.reduce((a, b) => (b.length > a.length ? b : a), words[0]);
    const points = words.reduce((sum, w) => sum + wordPoints(w.length, depth, mult), 0);
    game.score += points;
    game.wordsCleared += words.length;
    if (best.length > game.bestWord.length) game.bestWord = best.word;
    game.level = Math.floor(game.wordsCleared / WORDS_PER_LEVEL) + 1;
    // Every 5th cleared word earns a wildcard for the next drop.
    game.wordsSinceWildcard += words.length;
    if (game.wordsSinceWildcard >= WORDS_PER_WILDCARD) {
      game.wordsSinceWildcard -= WORDS_PER_WILDCARD;
      game.wildPending = true;
    }
    showPopup(best.word, points, depth, mult);
    showFloatScore(best.row, points);
    paintHud(game);
    await sleep(550);
    for (const w of words) {
      for (let i = 0; i < w.length; i++) game.grid[w.row][w.col + i] = null;
    }
    collapseColumns();
    paint(game.grid, null);
    await sleep(120);
  }
  // A clear refreshes the window; a drop that cleared nothing only counts
  // against the streak once the window runs out.
  if (!clearedThisDrop) {
    game.dropsSinceClear++;
    if (game.dropsSinceClear >= STREAK_WINDOW) game.streak = 0;
  } else {
    game.dropsSinceClear = 0;
  }
  game.combo = 1;
  game.resolving = false;
  paintHud(game);
  if (game.screen === 'playing') {
    spawnFalling();
    // Repaint now: without this the letter that just landed keeps the
    // falling tile's look until the next drop tick repaints the board.
    paint(game.grid, game.falling);
  }
}

/** Let letters above a gap fall straight down, column by column. */
function collapseColumns() {
  for (let c = 0; c < COLS; c++) {
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (game.grid[r][c] !== null) {
        game.grid[write][c] = game.grid[r][c];
        if (write !== r) game.grid[r][c] = null;
        write--;
      }
    }
  }
}

function moveFalling(dc) {
  const f = game.falling;
  if (!f || game.screen !== 'playing' || game.resolving) return;
  const nc = f.col + dc;
  if (nc < 0 || nc >= COLS) return;
  if (game.grid[f.row][nc] !== null) return;
  f.col = nc;
  paint(game.grid, f);
}

function softDrop() {
  const f = game.falling;
  if (!f || game.screen !== 'playing' || game.resolving) return;
  if (canFall()) {
    f.row++;
    game.dropTimer = 0;
    paint(game.grid, f);
  } else {
    landFalling();
  }
}

function hardDrop() {
  const f = game.falling;
  if (!f || game.screen !== 'playing' || game.resolving) return;
  while (canFall()) f.row++;
  landFalling();
}

function startGame() {
  resetGame();
  game.screen = 'playing';
  showScreen('play');
  paint(game.grid, game.falling);
  paintHud(game);
  game.lastTick = performance.now();
  requestAnimationFrame(tick);
}

function endGame() {
  game.screen = 'over';
  game.falling = null;
  paintFinal(game);
  showScreen('over');
}

function togglePause() {
  if (game.screen === 'playing') {
    game.screen = 'paused';
    showPopup('PAUSED', 0, 1);
  } else if (game.screen === 'paused') {
    game.screen = 'playing';
    hidePopup();
    game.lastTick = performance.now();
    requestAnimationFrame(tick);
  }
}

function tick(now) {
  if (game.screen !== 'playing') return;
  const dt = now - game.lastTick;
  game.lastTick = now;
  if (!game.resolving && game.falling) {
    game.dropTimer += dt;
    if (game.dropTimer >= dropIntervalMs(game.level)) {
      game.dropTimer = 0;
      if (canFall()) {
        game.falling.row++;
        paint(game.grid, game.falling);
      } else {
        landFalling();
      }
    }
  }
  requestAnimationFrame(tick);
}

// ---- demo hooks: fixed boards for screenshots (?demo=playing / ?demo=gameover) ----
function demoPlaying() {
  const g = emptyGrid();
  const put = (row, word) => { [...word].forEach((ch, i) => { g[row][i] = ch; }); };
  put(11, 'CASCADE');
  put(10, 'PUZZLE');
  g[9][2] = 'T'; g[8][3] = 'R'; g[9][5] = 'E'; g[8][1] = 'A';
  // A wildcard tile waiting on the board, one drop from a word.
  g[9][0] = '★';
  game.grid = g;
  game.score = 1240;
  game.combo = 3;
  game.bestCombo = 3;
  game.streak = 3;
  game.bestStreak = 4;
  game.wordsCleared = 18;
  game.bestWord = 'PUZZLE';
  game.level = 4;
  game.nextLetter = 'R';
  game.screen = 'playing';
  showScreen('play');
  paintHud(game);
  const flash = [];
  for (let c = 0; c < 7; c++) flash.push({ row: 11, col: c });
  paint(g, { row: 5, col: 3, letter: 'E' }, flash);
  showPopup('CASCADE', 210, 3, 3, true);
  showFloatScore(11, 210);
}

function demoGameOver() {
  const g = emptyGrid();
  const rows = ['CASCADE', 'PUZZLE', 'LETTER', 'GARDEN', 'BRIDGE', 'PLANET', 'ROCKET', 'CASTLE', 'FLOWER', 'ORANGE', 'BANANA', 'CHERRY'];
  rows.forEach((word, r) => { [...word].forEach((ch, i) => { g[r][i] = ch; }); });
  game.grid = g;
  game.score = 1240;
  game.wordsCleared = 18;
  game.bestWord = 'CASCADE';
  game.bestCombo = 3;
  game.bestStreak = 4;
  paint(g, null);
  paintFinal(game);
  showScreen('over');
}

// ---- boot ----
async function boot() {
  await loadDictionary();
  buildBoard();
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo === 'playing') { demoPlaying(); return; }
  if (demo === 'gameover') { demoGameOver(); return; }
  showScreen('title');
  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('again-btn').addEventListener('click', startGame);
  bindInput({
    left: () => moveFalling(-1),
    right: () => moveFalling(1),
    down: softDrop,
    drop: hardDrop,
    pause: togglePause,
    restart: () => { if (game.screen === 'playing' || game.screen === 'paused') startGame(); },
  });
}

boot();
