// render.js — draws Anagram Cascade into the DOM: the grid, the HUD,
// the clear flash, the score popup, and which screen is showing.

export const COLS = 7;
export const ROWS = 12;

const boardEl = document.getElementById('board');
const popupEl = document.getElementById('popup');
const hud = {
  score: document.getElementById('hud-score'),
  combo: document.getElementById('hud-combo'),
  level: document.getElementById('hud-level'),
  words: document.getElementById('hud-words'),
  best: document.getElementById('hud-best'),
  next: document.getElementById('hud-next'),
};
const screens = {
  title: document.getElementById('title-screen'),
  play: document.getElementById('play-screen'),
  over: document.getElementById('over-screen'),
};

let cells = [];

/** Build the empty 7x12 cell grid once. */
export function buildBoard() {
  boardEl.innerHTML = '';
  cells = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      boardEl.appendChild(cell);
      row.push(cell);
    }
    cells.push(row);
  }
}

/**
 * Paint one frame. `grid` is rows of letters or null. `falling` is the
 * in-flight letter { row, col, letter } or null. `flash` is a list of
 * { row, col } cells to highlight as a word being cleared.
 */
export function paint(grid, falling, flash = []) {
  const flashSet = new Set(flash.map((p) => `${p.row},${p.col}`));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = cells[r][c];
      const letter = grid[r][c];
      cell.textContent = letter ?? '';
      cell.className = 'cell';
      if (flashSet.has(`${r},${c}`)) cell.classList.add('word');
      else if (letter !== null) cell.classList.add('filled');
    }
  }
  if (falling) {
    const cell = cells[falling.row][falling.col];
    cell.textContent = falling.letter;
    cell.className = 'cell falling';
  }
}

/** Update the score / combo / level / words / best-word / next-letter HUD. */
export function paintHud(state) {
  hud.score.textContent = String(state.score);
  hud.combo.textContent = `×${state.combo}`;
  hud.level.textContent = String(state.level);
  hud.words.textContent = String(state.wordsCleared);
  hud.best.textContent = state.bestWord || '—';
  hud.next.textContent = state.nextLetter;
}

/** Show the "+210 CASCADE!" popup. Sticky popups (demo shots) stay up. */
let popupTimer = null;
export function showPopup(word, points, combo, sticky = false) {
  popupEl.innerHTML = `<div class="pop-word">${word}</div><div class="pop-points">+${points} &middot; combo &times;${combo}</div>`;
  popupEl.classList.remove('hidden');
  clearTimeout(popupTimer);
  if (!sticky) popupTimer = setTimeout(() => popupEl.classList.add('hidden'), 1100);
}

export function hidePopup() {
  popupEl.classList.add('hidden');
}

/** Show exactly one of the title / play / game-over screens. */
export function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle('hidden', key !== name);
  }
}

/** Fill the game-over screen with the final stats. */
export function paintFinal(state) {
  document.getElementById('final-score').textContent = String(state.score);
  document.getElementById('final-words').textContent = String(state.wordsCleared);
  document.getElementById('final-best').textContent = state.bestWord || '—';
  document.getElementById('final-combo').textContent = `×${state.bestCombo}`;
}
