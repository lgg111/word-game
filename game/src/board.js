// The game's rules and state, with no drawing and no browser in it: the letter grid, the
// falling tiles, the player's selection, the dictionary check, scoring, levels and the lucky
// letter. step() advances one fixed step and returns what happened as bit flags, so the caller
// can react without the board knowing about screens or sound. Nothing here allocates after
// createBoard returns, except the small popup list, which is capped.
import { COMBO, DANGER_ROW, DROP, GRID, LEVEL, LETTER_BAG, LUCKY_LETTERS, MIN_WORD } from './config.js';
import { isWord, scoreWord } from './words.js';

export const EVENT_WORD = 1;
export const EVENT_MISS = 2;
export const EVENT_OVER = 4;
export const EVENT_LEVEL = 8;

/** A falling tile: its letter, its column, and how far down it has fallen, in pixels. */
function drawLetter(random) {
  let total = 0;
  for (let index = 0; index < LETTER_BAG.length; index += 1) total += LETTER_BAG[index][1];
  let roll = random() * total;
  for (let index = 0; index < LETTER_BAG.length; index += 1) {
    roll -= LETTER_BAG[index][1];
    if (roll <= 0) return LETTER_BAG[index][0];
  }
  return 'E';
}

function cellY(row) {
  return GRID.y + row * (GRID.cell + GRID.gap);
}

export function createBoard(random) {
  // The grid: grid[col][row], a letter or null, row 0 at the top, row 9 at the bottom.
  const grid = [];
  for (let col = 0; col < GRID.cols; col += 1) grid.push(new Array(GRID.rows).fill(null));
  // The falling tiles, a fixed pool.
  const falling = [];
  for (let index = 0; index < 12; index += 1) falling.push({ active: false, letter: 'A', col: 0, y: 0 });
  const state = {
    grid,
    falling,
    selection: [],
    score: 0,
    words: 0,
    bestWord: '',
    bestScore: 0,
    combo: 0,
    level: 1,
    elapsed: 0,
    lucky: 'E',
    dropTimer: DROP.interval,
    message: '',
    messageKind: '',
    shake: 0,
    popups: [],
    over: false,
    tallest: 0,
  };

  function reset() {
    for (let col = 0; col < GRID.cols; col += 1) grid[col].fill(null);
    for (const tile of falling) tile.active = false;
    state.selection.length = 0;
    state.score = 0;
    state.words = 0;
    state.bestWord = '';
    state.bestScore = 0;
    state.combo = 0;
    state.level = 1;
    state.elapsed = 0;
    state.lucky = LUCKY_LETTERS[Math.floor(random() * LUCKY_LETTERS.length)];
    state.dropTimer = DROP.interval;
    state.message = `Lucky letter: ${state.lucky} — words with ${state.lucky} score double`;
    state.messageKind = 'info';
    state.shake = 0;
    state.popups.length = 0;
    state.over = false;
    state.tallest = 0;
    // Seed the board: the bottom three rows start filled, so the player can spell a word at
    // once instead of waiting for the letters to fall.
    for (let row = GRID.rows - 3; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) grid[col][row] = drawLetter(random);
    }
    state.tallest = 3;
  }

  function tallestStack() {
    let tallest = 0;
    for (let col = 0; col < GRID.cols; col += 1) {
      let height = 0;
      for (let row = GRID.rows - 1; row >= 0; row -= 1) {
        if (grid[col][row] !== null) height += 1;
        else break;
      }
      if (height > tallest) tallest = height;
    }
    return tallest;
  }

  /** The lowest empty row of a column, or -1 when the column is full. */
  function lowestEmpty(col) {
    for (let row = GRID.rows - 1; row >= 0; row -= 1) if (grid[col][row] === null) return row;
    return -1;
  }

  function freeTile() {
    for (let index = 0; index < falling.length; index += 1) if (!falling[index].active) return falling[index];
    return null;
  }

  function spawnLetter() {
    const tile = freeTile();
    if (tile === null) return;
    const col = Math.floor(random() * GRID.cols);
    tile.active = true;
    tile.letter = drawLetter(random);
    tile.col = col;
    tile.y = GRID.y - GRID.cell - GRID.gap;
  }

  function fallSpeed() {
    return Math.min(DROP.maxFallSpeed, DROP.fallSpeed + DROP.fallSpeedPerLevel * (state.level - 1));
  }

  function dropInterval() {
    return Math.max(DROP.minInterval, DROP.interval - DROP.intervalPerLevel * (state.level - 1));
  }

  /** Let the tiles above fall into the gaps a cleared word left, column by column. */
  function applyGravity() {
    for (let col = 0; col < GRID.cols; col += 1) {
      const column = grid[col];
      const letters = [];
      for (let row = GRID.rows - 1; row >= 0; row -= 1) if (column[row] !== null) letters.push(column[row]);
      for (let row = GRID.rows - 1, index = 0; row >= 0; row -= 1, index += 1) {
        column[row] = index < letters.length ? letters[index] : null;
      }
    }
  }

  /** The word the player has selected, in the order it was picked. */
  function currentWord() {
    let word = '';
    for (const cell of state.selection) word += grid[cell.col][cell.row];
    return word;
  }

  function isSelected(col, row) {
    for (const cell of state.selection) if (cell.col === col && cell.row === row) return true;
    return false;
  }

  /** Add a tile to the selection: it must hold a letter, be unused, and touch the last pick. */
  function select(col, row) {
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return false;
    if (grid[col][row] === null || isSelected(col, row)) return false;
    if (state.selection.length > 0) {
      const last = state.selection[state.selection.length - 1];
      if (Math.abs(last.col - col) + Math.abs(last.row - row) !== 1) return false;
    }
    state.selection.push({ col, row });
    return true;
  }

  function clearSelection() {
    state.selection.length = 0;
  }

  /**
   * Spell the selected word. A real word of three letters or more clears its tiles, drops the
   * ones above and scores; anything else shakes the selection and breaks the combo.
   */
  function submit() {
    const word = currentWord();
    if (word.length < MIN_WORD) {
      state.message = `Too short — words need ${MIN_WORD} letters or more`;
      state.messageKind = 'info';
      state.shake = 0.4;
      clearSelection();
      return { ok: false, events: 0 };
    }
    if (!isWord(word)) {
      state.message = `"${word}" is not a word — try again`;
      state.messageKind = 'bad';
      state.shake = 0.6;
      state.combo = 0;
      clearSelection();
      return { ok: false, events: EVENT_MISS };
    }
    const combo = state.combo + 1;
    const points = scoreWord(word, state.lucky, combo);
    const lucky = word.toUpperCase().includes(state.lucky);
    state.score += points;
    state.words += 1;
    state.combo = combo;
    if (points > state.bestScore || word.length > state.bestWord.length) {
      state.bestWord = word.toUpperCase();
      state.bestScore = points;
    }
    const cleared = state.selection.slice();
    for (const cell of cleared) grid[cell.col][cell.row] = null;
    clearSelection();
    applyGravity();
    state.popups.push({ text: `+${points}`, x: 0, y: 0, life: 1, lucky });
    if (state.popups.length > 6) state.popups.shift();
    state.message = lucky
      ? `LUCKY! "${word.toUpperCase()}" uses ${state.lucky} — +${points}`
      : `"${word.toUpperCase()}" — +${points}${combo > 1 ? ` (combo x${combo})` : ''}${word.length >= 6 ? ' — LONG WORD +50!' : ''}`;
    state.messageKind = 'good';
    return { ok: true, events: EVENT_WORD, points, word: word.toUpperCase() };
  }

  /**
   * One fixed step. `harmless` is the title screen's backdrop: letters fall and stack but the
   * round never ends — when the stack would hit the ceiling the board clears and carries on.
   */
  function step(dt, harmless) {
    let events = 0;
    state.elapsed += dt;
    const level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (level !== state.level) {
      state.level = level;
      events |= EVENT_LEVEL;
      state.message = `Level ${level} — the letters fall faster`;
      state.messageKind = 'info';
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    for (const popup of state.popups) popup.life -= dt * 0.8;
    state.popups = state.popups.filter((popup) => popup.life > 0);

    state.dropTimer -= dt;
    if (state.dropTimer <= 0) {
      spawnLetter();
      state.dropTimer += dropInterval();
    }

    const speed = fallSpeed();
    for (let index = 0; index < falling.length; index += 1) {
      const tile = falling[index];
      if (!tile.active) continue;
      tile.y += speed * dt;
      const row = lowestEmpty(tile.col);
      if (row === -1) {
        // The column is full: the avalanche has reached the ceiling.
        tile.active = false;
        if (harmless) {
          for (let col = 0; col < GRID.cols; col += 1) grid[col].fill(null);
        } else {
          state.over = true;
          events |= EVENT_OVER;
        }
        continue;
      }
      if (tile.y >= cellY(row)) {
        grid[tile.col][row] = tile.letter;
        tile.active = false;
        if (row <= DANGER_ROW && !harmless) {
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }
    state.tallest = tallestStack();
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    select,
    clearSelection,
    currentWord,
    isSelected,
    submit,
    tallestStack,
  };
}
