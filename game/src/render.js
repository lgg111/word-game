// Drawing only: the board's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop colour.
// The board sits in the middle, a how-to panel on the left, the word and the score on the right,
// so every screenshot shows the rules, the game and the feedback at once.
import { BUTTONS, FIELD, FONT, GRID, MIN_WORD, PALETTE } from './config.js';
import { LETTER_POINTS as POINTS } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD = { top: 18, scoreX: 24, levelX: 640, bestX: 1256 };
const LEFT = { x: 24, width: 252 };
const RIGHT = { x: 788, width: 468 };
const WORD_Y = 150;
const BUTTON_Y = 250;
const MESSAGE_Y = 330;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const levelLabel = cachedLabel('LEVEL ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight, baseline) {
    const key = `${size}:${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Convert a client (mouse) position to playfield coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * canvas.width / view.scale - view.x / view.scale,
      y: (clientY - rect.top) / rect.height * canvas.height / view.scale - view.y / view.scale,
    };
  }

  function cellX(col) {
    return GRID.x + col * (GRID.cell + GRID.gap);
  }
  function cellY(row) {
    return GRID.y + row * (GRID.cell + GRID.gap);
  }

  /** The grid cell (if any) under a playfield point. */
  function cellAt(x, y) {
    const col = Math.floor((x - GRID.x) / (GRID.cell + GRID.gap));
    const row = Math.floor((y - GRID.y) / (GRID.cell + GRID.gap));
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
    const withinX = x - cellX(col) < GRID.cell;
    const withinY = y - cellY(row) < GRID.cell;
    return withinX && withinY ? { col, row } : null;
  }

  function drawTile(letter, x, y, selected, order, lucky, ghost) {
    const size = GRID.cell;
    context.fillStyle = ghost ? PALETTE.tileGhost : selected ? PALETTE.tileSelected : PALETTE.tile;
    context.fillRect(x, y, size, size);
    context.strokeStyle = selected ? PALETTE.tileSelectedEdge : lucky ? PALETTE.tileLucky : PALETTE.tileEdge;
    context.lineWidth = selected || lucky ? 3 : 1.5;
    context.strokeRect(x + 1, y + 1, size - 2, size - 2);
    const colour = selected ? '#1a1d26' : lucky ? PALETTE.lucky : PALETTE.text;
    text(letter, x + size / 2, y + size / 2, 34, colour, 'center', '700', 'middle');
    const points = POINTS[letter] ?? 1;
    text(String(points), x + size - 7, y + size - 7, 13, selected ? '#1a1d26' : PALETTE.muted, 'right');
    if (order > 0) {
      context.fillStyle = selected ? '#1a1d26' : PALETTE.accent;
      context.beginPath();
      context.arc(x + 11, y + 11, 9, 0, Math.PI * 2);
      context.fill();
      text(String(order), x + 11, y + 11, 12, selected ? PALETTE.tileSelected : '#1a1d26', 'center', '700', 'middle');
    }
  }

  function drawBoard(state, screen) {
    // The board's frame and the danger line at the top row.
    const boardW = GRID.cols * GRID.cell + (GRID.cols - 1) * GRID.gap;
    const boardH = GRID.rows * GRID.cell + (GRID.rows - 1) * GRID.gap;
    context.fillStyle = PALETTE.sky;
    context.fillRect(GRID.x - 10, GRID.y - 10, boardW + 20, boardH + 20);
    const danger = state.tallest >= GRID.rows - 2;
    context.strokeStyle = danger ? PALETTE.danger : PALETTE.panelEdge;
    context.lineWidth = danger ? 3 : 1.5;
    context.strokeRect(GRID.x - 10, GRID.y - 10, boardW + 20, boardH + 20);
    // The danger line: the top row the stack must never fill.
    context.fillStyle = danger ? PALETTE.danger : PALETTE.panelEdge;
    context.fillRect(GRID.x - 10, GRID.y - 4, boardW + 20, 3);
    text('DANGER LINE — do not let the letters reach it', GRID.x + boardW / 2, GRID.y - 18, 15, danger ? PALETTE.danger : PALETTE.muted, 'center');

    const shakeX = state.shake > 0 ? Math.sin(state.shake * 40) * 4 * state.shake : 0;
    // The locked letters.
    for (let col = 0; col < GRID.cols; col += 1) {
      for (let row = 0; row < GRID.rows; row += 1) {
        const letter = state.grid[col][row];
        if (letter === null) continue;
        const selectedIndex = state.selection.findIndex((cell) => cell.col === col && cell.row === row);
        drawTile(letter, cellX(col) + shakeX, cellY(row), selectedIndex >= 0, selectedIndex + 1, letter === state.lucky, false);
      }
    }
    // The letters still falling.
    for (const tile of state.falling) {
      if (!tile.active) continue;
      drawTile(tile.letter, cellX(tile.col) + shakeX, tile.y, false, 0, tile.letter === state.lucky, false);
    }
    // The selection's path, drawn over the tiles: a wide soft glow under a bright core,
    // so the drag reads at a glance even when the sheet is shrunk.
    if (state.selection.length > 1) {
      const points = state.selection.map((cell) => ({
        x: cellX(cell.col) + GRID.cell / 2 + shakeX,
        y: cellY(cell.row) + GRID.cell / 2,
      }));
      context.globalAlpha = 0.35;
      context.strokeStyle = PALETTE.tileSelected;
      context.lineWidth = 12;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.stroke();
      context.globalAlpha = 1;
      context.strokeStyle = PALETTE.tileSelected;
      context.lineWidth = 5;
      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.stroke();
    }
    // The floating score popups.
    for (const popup of state.popups) {
      const alpha = Math.max(0, Math.min(1, popup.life));
      context.globalAlpha = alpha;
      text(popup.text, FIELD.width / 2, 120 - (1 - popup.life) * 60, 30, popup.lucky ? PALETTE.lucky : PALETTE.good, 'center', '700');
      context.globalAlpha = 1;
    }
    // The danger warning when the stack nears the ceiling.
    if (danger && screen === SCREEN_PLAY) {
      text('THE STACK IS AT THE TOP — SPELL FAST!', GRID.x + boardW / 2, GRID.y + boardH + 26, 18, PALETTE.danger, 'center', '700');
    }
  }

  function drawHud(state, best) {
    // Baseline 'top' is passed explicitly: text() would otherwise reset it to 'alphabetic'
    // and the glyphs' tops would be cut off at the canvas edge.
    text(scoreLabel(state.score), HUD.scoreX, HUD.top, 30, PALETTE.text, 'left', '700', 'top');
    text(levelLabel(state.level), HUD.levelX, HUD.top, 30, PALETTE.text, 'center', '700', 'top');
    text(bestLabel(best), HUD.bestX, HUD.top, 30, PALETTE.text, 'right', '700', 'top');
  }

  function drawLeftPanel(state) {
    const x = LEFT.x;
    const width = LEFT.width;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, GRID.y - 10, width, 420);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x, GRID.y - 10, width, 420);
    text('HOW TO PLAY', x + 16, GRID.y + 16, 20, PALETTE.accent, 'left', '700');
    const lines = [
      'Letters rain down and stack up.',
      'Drag across touching letters',
      'to spell a word — 3 letters',
      'or more.',
      '',
      'A real word clears its tiles.',
      'A wrong word breaks the combo.',
      '',
      '6-letter words earn a +50 bonus.',
      'If the stack hits the top line,',
      'the round is over.',
    ];
    context.textBaseline = 'top';
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index] === '') continue;
      text(lines[index], x + 16, GRID.y + 52 + index * 22, 16, PALETTE.muted, 'left');
    }
    // The danger gauge: how tall the stack is, out of the 10 rows.
    const gaugeY = GRID.y + 300;
    text('STACK', x + 16, gaugeY, 16, PALETTE.muted, 'left', '700');
    const gaugeW = width - 32;
    const gaugeH = 18;
    context.fillStyle = PALETTE.tileGhost;
    context.fillRect(x + 16, gaugeY + 24, gaugeW, gaugeH);
    const fill = Math.min(1, state.tallest / GRID.rows);
    context.fillStyle = fill > 0.75 ? PALETTE.danger : fill > 0.5 ? PALETTE.lucky : PALETTE.good;
    context.fillRect(x + 16, gaugeY + 24, gaugeW * fill, gaugeH);
    text(`${state.tallest} / ${GRID.rows} rows high`, x + 16, gaugeY + 68, 15, PALETTE.muted, 'left');
  }

  function drawRightPanel(state, word) {
    const x = RIGHT.x;
    const width = RIGHT.width;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, GRID.y - 10, width, 420);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x, GRID.y - 10, width, 420);
    text('YOUR WORD', x + 16, GRID.y + 16, 20, PALETTE.accent, 'left', '700');
    // The word preview, big and readable.
    const shown = word === '' ? '— drag letters to spell —' : word.toUpperCase();
    text(shown, x + width / 2, WORD_Y + 25, word === '' ? 22 : 48, word === '' ? PALETTE.muted : PALETTE.text, 'center', '700', 'middle');
    const hint = word.length >= MIN_WORD ? `${word.length} letters — press Enter or SPELL IT` : word === '' ? '' : `${word.length} letter${word.length === 1 ? '' : 's'} — need ${MIN_WORD} or more`;
    if (hint !== '') text(hint, x + width / 2, WORD_Y + 46, 16, PALETTE.muted, 'center');
    // The SPELL and CLEAR buttons.
    const spell = BUTTONS.spell;
    const clear = BUTTONS.clear;
    context.fillStyle = word.length >= MIN_WORD ? PALETTE.button : PALETTE.tile;
    context.fillRect(spell.x, spell.y, spell.width, spell.height);
    text('SPELL IT ⏎', spell.x + spell.width / 2, spell.y + spell.height / 2, 22, word.length >= MIN_WORD ? PALETTE.buttonText : PALETTE.muted, 'center', '700', 'middle');
    context.fillStyle = PALETTE.tile;
    context.fillRect(clear.x, clear.y, clear.width, clear.height);
    context.strokeStyle = PALETTE.tileEdge;
    context.lineWidth = 1.5;
    context.strokeRect(clear.x, clear.y, clear.width, clear.height);
    text('CLEAR ⌫', clear.x + clear.width / 2, clear.y + clear.height / 2, 22, PALETTE.text, 'center', '700', 'middle');
    // The feedback message.
    const messageColour = state.messageKind === 'good' ? PALETTE.good : state.messageKind === 'bad' ? PALETTE.danger : PALETTE.muted;
    text(state.message, x + width / 2, MESSAGE_Y, 17, messageColour, 'center');
    // The lucky letter, the combo, the words and the best word.
    const infoY = MESSAGE_Y + 44;
    text(`LUCKY LETTER  ${state.lucky}  — words with ${state.lucky} score ×2`, x + 16, infoY, 18, PALETTE.lucky, 'left', '700');
    text(`Combo ×${1 + Math.min(1, 0.25 * Math.max(0, state.combo - 1))}  ·  ${state.combo} in a row`, x + 16, infoY + 30, 17, PALETTE.text, 'left');
    text(`Words spelled: ${state.words}`, x + 16, infoY + 60, 17, PALETTE.text, 'left');
    text(`Best word: ${state.bestWord === '' ? '—' : `${state.bestWord} (+${state.bestScore})`}`, x + 16, infoY + 90, 17, PALETTE.text, 'left');
    text('P pauses · Space starts · Enter spells', x + 16, infoY + 128, 15, PALETTE.muted, 'left');
  }

  /**
   * A centred panel: title, rules lines, an optional accent line for the twist (drawn in the
   * lucky colour so it reads first), an optional big score line for the game-over screen,
   * and the prompt. The fill is slightly see-through so the board behind shows at the edges.
   */
  function drawPanel(title, lines, prompt, accentLine, bigScore) {
    const width = 640;
    const lineHeight = 32;
    let height = 150 + lines.length * lineHeight + 80;
    if (accentLine) height += lineHeight;
    if (bigScore) height += 56;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.globalAlpha = 0.92;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.globalAlpha = 1;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', '700');
    let cursor = y + 128;
    if (bigScore) {
      text(bigScore, FIELD.width / 2, cursor + 28, 44, PALETTE.accent, 'center', '700');
      cursor += 56;
    }
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, cursor + index * lineHeight, 21, PALETTE.muted, 'center');
    }
    cursor += lines.length * lineHeight;
    if (accentLine) {
      text(accentLine, FIELD.width / 2, cursor, 22, PALETTE.lucky, 'center', '700');
      cursor += lineHeight;
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.accent, 'center', '700');
  }

  const TITLE_LINES = [
    'Letters rain down and stack up. Drag across',
    'touching letters to spell a word — 3 letters',
    'or more. A real word clears its tiles; a',
    'wrong word breaks the combo.',
    '',
    'Drag letters · Enter spells · Backspace clears · P pauses',
  ];
  const TITLE_TWIST = '★ Spell with the lucky letter — it scores DOUBLE ★';
  const PAUSED_LINES = ['The letters will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the panels, the board and the HUD for the screen the game is on. */
  function draw(boardState, screen, best, word) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBoard(boardState, screen);
    drawLeftPanel(boardState);
    drawRightPanel(boardState, word);
    drawHud(boardState, best);
    if (screen === SCREEN_TITLE) {
      drawPanel('WORD AVALANCHE', TITLE_LINES, 'Press Space or click to play', TITLE_TWIST, null);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume', null, null);
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `${boardState.words} words spelled`;
      OVER_LINES[1] = `Best word: ${boardState.bestWord === '' ? '—' : `${boardState.bestWord} (+${boardState.bestScore})`}`;
      OVER_LINES[2] = `Best score: ${best}`;
      drawPanel('The avalanche won', OVER_LINES, 'Press Space or click to play again', null, `SCORE ${boardState.score}`);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField, cellAt };
}
