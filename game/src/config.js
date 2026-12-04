// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The letter grid: 8 columns, 10 rows, with side panels for the rules and the word. */
export const GRID = {
  cols: 8,
  rows: 10,
  cell: 52,
  gap: 6,
  x: 300,
  y: 104,
};
/** The danger line: the row whose top the stack must never reach. */
export const DANGER_ROW = 0;

/** How a round starts, and how it speeds up as the level rises. */
export const DROP = {
  interval: 1.15,
  intervalPerLevel: 0.09,
  minInterval: 0.45,
  fallSpeed: 210,
  fallSpeedPerLevel: 22,
  maxFallSpeed: 420,
};

/** Seconds of play per level; speeds and drop rates stop growing at the last level. */
export const LEVEL = { seconds: 45, max: 10 };

/** The shortest word a player may spell. */
export const MIN_WORD = 3;

/**
 * The letter bag a falling tile draws from: English letter frequencies, vowels heavy, so the
 * board stays spellable. Each entry is [letter, weight]; the weights add to 100.
 */
export const LETTER_BAG = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['N', 6], ['R', 6], ['T', 6],
  ['L', 4], ['S', 4], ['D', 4], ['U', 4], ['G', 3],
  ['B', 2], ['C', 2], ['M', 2], ['P', 2], ['F', 2], ['H', 2], ['V', 2], ['W', 2], ['Y', 2],
  ['K', 1], ['J', 1], ['X', 1], ['Q', 1], ['Z', 1],
];

/** The lucky letter: one per round, drawn from the vowels and the common consonants. */
export const LUCKY_LETTERS = ['E', 'A', 'T', 'O', 'N', 'R', 'I', 'S', 'L'];

/** The on-screen SPELL and CLEAR buttons (right panel), in playfield coordinates. */
export const BUTTONS = {
  spell: { x: 804, y: 250, width: 210, height: 56 },
  clear: { x: 1030, y: 250, width: 210, height: 56 },
};

/** The combo multiplier: each word in a row without a miss adds a quarter, up to double. */
export const COMBO = { step: 0.25, max: 2 };

export const PALETTE = {
  backdrop: '#10131a',
  sky: '#171c28',
  panel: '#232a3a',
  panelEdge: '#39415a',
  text: '#f2f4f8',
  muted: '#9aa3b5',
  accent: '#f2c94c',
  lucky: '#ff9f43',
  danger: '#e5534b',
  good: '#4ade80',
  tile: '#2b3247',
  tileEdge: '#4a5470',
  tileSelected: '#f2c94c',
  tileSelectedEdge: '#ffd97a',
  tileLucky: '#ff9f43',
  tileGhost: '#1d2333',
  button: '#f2c94c',
  buttonText: '#1a1d26',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-avalanche.best';
