// main.js — Anagram Cascade: the game itself.
// Letters fall one at a time into a 7x12 grid. Steer each letter, land it,
// and any row that spells a dictionary word clears; the letters above fall
// and may spell more words (a cascade). The stack rising to the top ends
// the game. No network, no login, no model calls — everything is local.

import { loadDictionary, findWords, drawLetter } from './words.js';
import { COLS, ROWS, buildBoard, paint, paintHud, showPopup, hidePopup, showScreen, paintFinal } from './render.js';
import { bindInput } from './input.js';

const SPAWN_COL = 3;
const BASE_INTERVAL_MS = 900;
const LEVEL_STEP_MS = 40;
const MIN_INTERVAL_MS = 250;
const WORDS_PER_LEVEL = 5;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function emptyGrid() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function dropIntervalMs(level) {
  return Math.max(MIN_INTERVAL_MS, BASE_INTERVAL_MS - LEVEL_STEP_MS * (level - 1));
}

const game = {
  screen: 'title', // 'title' | 'playing' | 'paused' | 'over'
  grid: emptyGrid(),
  falling: null, // { row, col, letter }
  nextLetter: 'A',
  score: 0,
  combo: 1,
  bestCombo: 1,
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
  for (;;) {
    const words = findWords(game.grid);
    if (words.length === 0) break;
    depth++;
    game.combo = depth;
    if (depth > game.bestCombo) game.bestCombo = depth;
    // Flash the words, then clear them.
    const flashCells = [];
    for (const w of words) {
      for (let i = 0; i < w.length; i++) flashCells.push({ row: w.row, col: w.col + i });
    }
    paint(game.grid, null, flashCells);
    const best = words.reduce((a, b) => (b.length > a.length ? b : a), words[0]);
    const points = words.reduce((sum, w) => sum + w.length * 10 * depth, 0);
    game.score += points;
    game.wordsCleared += words.length;
    if (best.length > game.bestWord.length) game.bestWord = best.word;
    game.level = Math.floor(game.wordsCleared / WORDS_PER_LEVEL) + 1;
    showPopup(best.word, points, depth);
    paintHud(game);
    await sleep(550);
    for (const w of words) {
      for (let i = 0; i < w.length; i++) game.grid[w.row][w.col + i] = null;
    }
    collapseColumns();
    paint(game.grid, null);
    await sleep(120);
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
  game.grid = g;
  game.score = 1240;
  game.combo = 3;
  game.bestCombo = 3;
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
  showPopup('CASCADE', 210, 3, true);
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
