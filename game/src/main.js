// Boot and the one loop: input is read every frame, the board advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. Dragging across the board picks
// letters; Enter or the SPELL IT button spells the word; Backspace or CLEAR drops the pick.
//
// ?seed=N fixes the letter drops. ?shot=start|play|words|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, BUTTONS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createBoard, EVENT_LEVEL, EVENT_MISS, EVENT_OVER, EVENT_WORD } from './board.js';
import { DICTIONARY } from './words.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SUBMIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const board = createBoard(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.toField(x, y));
// A handle for automated tests (drag a word, submit it, read the score); harmless in play.
window.__board = board;
window.__renderer = renderer;
window.__dictionary = DICTIONARY;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}

function runShot(name) {
  const scene = stageShot(name, board);
  let painted = 0;
  function paint() {
    renderer.draw(board.state, scene.screen, scene.best, board.currentWord());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let dragCell = null;
  let pressHandled = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    board.reset();
    accumulator = 0;
    dragCell = null;
    screen = SCREEN_PLAY;
    announce(`Playing. Lucky letter ${board.state.lucky}. Drag letters to spell a word.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (board.state.score > best) {
      best = board.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${board.state.score}. Best ${best}.`);
  }

  function spellWord() {
    const result = board.submit();
    if (result.ok) announce(`"${result.word}" — ${result.points} points. Score ${board.state.score}.`);
    else if (board.state.messageKind === 'bad') announce(board.state.message);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return; // Starting the game eats the press; it does not also spell a word.
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SUBMIT) spellWord();
    else if (actions & ACTION_CLEAR) {
      board.clearSelection();
      announce('Cleared.');
    }
  }

  /** The pointer's drag across the board: press a tile to start, cross neighbours to extend. */
  function handleDrag() {
    const point = input.dragPoint();
    if (point === null) {
      dragCell = null;
      pressHandled = false;
      return;
    }
    // The first frame of a press: a press on a button is a button, not a drag, and fires once.
    if (!pressHandled) {
      pressHandled = true;
      if (inside(point, BUTTONS.spell)) {
        input.submit();
        return;
      }
      if (inside(point, BUTTONS.clear)) {
        input.clear();
        return;
      }
    }
    const cell = renderer.cellAt(point.x, point.y);
    if (cell === null) return;
    if (dragCell !== null && dragCell.col === cell.col && dragCell.row === cell.row) return;
    if (board.select(cell.col, cell.row)) dragCell = cell;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      board.step(STEP, true);
      return;
    }
    const events = board.step(STEP, false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_WORD) announce(board.state.message);
    else if (events & EVENT_MISS) announce(board.state.message);
    else if (events & EVENT_LEVEL) announce(`Level ${board.state.level}. The letters fall faster.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) handleDrag();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(board.state, screen, best, board.currentWord());
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Avalanche. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
