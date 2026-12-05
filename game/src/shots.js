// The screenshot scenes behind ?shot=start|play|words|end. Each one plays the real rules
// forward from a fresh board for a fixed number of steps, steered by a simple autopilot that
// finds a real word on the board and spells it, so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { GRID, STEP } from './config.js';
import { isWord, scoreWord } from './words.js';
import { EVENT_OVER } from './board.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 10;
const PLAY_SECONDS = 36;
const WORDS_SECONDS = 55;
const END_LIMIT_SECONDS = 600;
/** How often the autopilot spells a word, in seconds of game time (per scene, below). */
const SPELL_EVERY_END = 2.0;
const SPELL_EVERY_WORDS = 3.0;
const SPELL_EVERY_PLAY = 3.5;
/** The longest word the autopilot will look for. */
const MAX_WORD = 7;

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Find a word on the board: a depth-first walk over touching tiles, up to MAX_WORD letters,
 * the longest found (a word using the lucky letter first). `minLen` is the shortest word to
 * accept; `minRow` keeps the word in the bottom rows (the cover's visible strip). Returns its
 * cells and its word.
 */
function findWord(board, preferLucky, minLen = 3, minRow = 0) {
  const state = board.state;
  let best = null;
  let bestScore = -1;
  const used = [];
  for (let col = 0; col < GRID.cols; col += 1) used.push(new Array(GRID.rows).fill(false));

  function walk(col, row, cells, text) {
    if (text.length >= minLen && isWord(text)) {
      const lucky = text.toUpperCase().includes(state.lucky);
      const score = scoreWord(text, state.lucky, 1) + text.length * 10 + (preferLucky && lucky ? 1000 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { cells: cells.slice(), word: text };
      }
    }
    if (text.length >= MAX_WORD) return;
    for (const [dc, dr] of DIRECTIONS) {
      const nextCol = col + dc;
      const nextRow = row + dr;
      if (nextCol < 0 || nextCol >= GRID.cols || nextRow < 0 || nextRow >= GRID.rows) continue;
      if (nextRow < minRow) continue;
      if (used[nextCol][nextRow]) continue;
      const letter = state.grid[nextCol][nextRow];
      if (letter === null) continue;
      used[nextCol][nextRow] = true;
      cells.push({ col: nextCol, row: nextRow });
      walk(nextCol, nextRow, cells, text + letter);
      cells.pop();
      used[nextCol][nextRow] = false;
    }
  }

  for (let col = 0; col < GRID.cols; col += 1) {
    for (let row = minRow; row < GRID.rows; row += 1) {
      const letter = state.grid[col][row];
      if (letter === null) continue;
      used[col][row] = true;
      walk(col, row, [{ col, row }], letter);
      used[col][row] = false;
    }
  }
  return best;
}

/** Spell a word the autopilot found, if there is one. */
function autopilotSpell(board, preferLucky) {
  const found = findWord(board, preferLucky);
  if (found === null) return false;
  for (const cell of found.cells) board.select(cell.col, cell.row);
  board.submit();
  return true;
}

/**
 * Set `board` to the named scene (start, play, words or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, board) {
  board.reset();
  if (name !== 'play' && name !== 'words' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) board.step(STEP, true);
    // Leave a word picked out in the bottom rows, where the title panel does not cover it,
    // so the cover shows a word being formed as well as the title and the rules.
    const picked = findWord(board, true, 3, GRID.rows - 3);
    if (picked !== null) {
      for (const cell of picked.cells) board.select(cell.col, cell.row);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'end' ? END_LIMIT_SECONDS : name === 'words' ? WORDS_SECONDS : PLAY_SECONDS;
  // Every scene prefers words using the lucky letter: they score double and read as the twist.
  const preferLucky = true;
  // The autopilot spells less often than letters fall, so the board stays full and dramatic
  // instead of being cleared to a few columns.
  const spellEvery = name === 'end' ? SPELL_EVERY_END : name === 'words' ? SPELL_EVERY_WORDS : SPELL_EVERY_PLAY;
  let spellTimer = 1.0;
  let best = 0;
  for (let t = 0; t < seconds; t += STEP) {
    const events = board.step(STEP, false);
    if (events & EVENT_OVER) break;
    // The end scene plays a while first, so its game-over screen shows a real score, then the
    // autopilot stops spelling and the stack is left to reach the ceiling.
    const spelling = name !== 'end' || t < 90;
    spellTimer -= STEP;
    if (spelling && spellTimer <= 0) {
      spellTimer = spellEvery;
      autopilotSpell(board, preferLucky);
    }
  }
  const over = board.state.over;
  if (over) {
    best = board.state.score;
    return { screen: SCREEN_OVER, best };
  }
  // Leave a long word picked out on the board, so the frame shows a big word in progress: the
  // selected tiles, the drag trail, the preview and the SPELL button lit. Wait for a 5-letter
  // word first (letting more letters fall between tries), then a 4-letter one, then any word —
  // trying all three lengths on the same board would always take the short word at once.
  for (const minLen of [5, 4, 3]) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const found = findWord(board, preferLucky, minLen);
      if (found !== null) {
        for (const cell of found.cells) board.select(cell.col, cell.row);
        return { screen: SCREEN_PLAY, best: 0 };
      }
      let ended = false;
      for (let index = 0; index < 2 / STEP; index += 1) {
        if (board.step(STEP, false) & EVENT_OVER) {
          ended = true;
          break;
        }
      }
      if (ended) return { screen: SCREEN_OVER, best: board.state.score };
    }
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
