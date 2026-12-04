// words.js — the dictionary and the word-finder for Anagram Cascade.
// A row "spells" a word when a run of touching letters in it contains a
// dictionary word as a contiguous substring. The longest word in a run wins.
// A ★ WILDCARD tile counts as any letter when a word is spelled.

export const MIN_WORD = 3;
export const MAX_WORD = 7;
export const WILDCARD = '★';

let dictionary = null;
let byLength = null;

/** Load the bundled word list (a local file — the game never fetches). */
export async function loadDictionary() {
  if (dictionary) return dictionary;
  const res = await fetch('data/words.json');
  const list = await res.json();
  dictionary = new Set(list.map((w) => String(w).toUpperCase()));
  byLength = new Map();
  for (const w of dictionary) {
    const len = w.length;
    if (!byLength.has(len)) byLength.set(len, []);
    byLength.get(len).push(w);
  }
  return dictionary;
}

/** True when `word` is in the dictionary. */
export function isWord(word) {
  return dictionary !== null && dictionary.has(word.toUpperCase());
}

/**
 * Find every word on the board. `grid` is rows of cells, each cell a letter
 * or null. Returns a list of { word, row, col, length } — one entry per
 * word found, longest word per run, rows scanned top to bottom.
 */
export function findWords(grid) {
  const found = [];
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    let c = 0;
    while (c < row.length) {
      if (row[c] === null) { c++; continue; }
      // A run of touching letters.
      let end = c;
      while (end < row.length && row[end] !== null) end++;
      const run = row.slice(c, end).join('');
      const hit = longestWordIn(run);
      if (hit) found.push({ word: hit.word, row: r, col: c + hit.start, length: hit.word.length });
      c = end;
    }
  }
  return found;
}

/** Longest dictionary word inside `run` (length MIN_WORD..MAX_WORD), or null. */
function longestWordIn(run) {
  for (let len = Math.min(MAX_WORD, run.length); len >= MIN_WORD; len--) {
    for (let start = 0; start + len <= run.length; start++) {
      const slice = run.slice(start, start + len);
      const match = matchSlice(slice);
      if (match) return { word: match, start };
    }
  }
  return null;
}

/**
 * The dictionary word a slice of the board spells, or null. A slice with no
 * ★ is a plain Set lookup; a slice with ★ tries every dictionary word of
 * the same length, letting ★ stand for any letter. Returns the real word
 * (so the popup and the best-word HUD show what was spelled).
 */
function matchSlice(slice) {
  if (dictionary.has(slice)) return slice;
  if (!slice.includes(WILDCARD)) return null;
  const candidates = byLength.get(slice.length) || [];
  outer: for (const word of candidates) {
    for (let i = 0; i < slice.length; i++) {
      if (slice[i] !== WILDCARD && slice[i] !== word[i]) continue outer;
    }
    return word;
  }
  return null;
}

/** Weighted letter bag: common letters fall more often, so words stay buildable. */
const BAG = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['N', 6], ['R', 6], ['T', 6],
  ['L', 4], ['S', 4], ['U', 4], ['D', 4], ['G', 3],
  ['B', 2], ['C', 2], ['M', 2], ['P', 2], ['F', 2], ['H', 2], ['V', 2], ['W', 2], ['Y', 2],
  ['K', 1], ['J', 1], ['X', 1], ['Q', 1], ['Z', 1],
];

export function drawLetter(random = Math.random) {
  const total = BAG.reduce((sum, [, n]) => sum + n, 0);
  let pick = Math.floor(random() * total);
  for (const [letter, n] of BAG) {
    pick -= n;
    if (pick < 0) return letter;
  }
  return 'E';
}
