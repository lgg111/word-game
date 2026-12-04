// Keyboard and pointer input. Dragging across the board picks letters; one-shot presses
// (start or restart, submit, clear, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. Pointer positions are
// reported in the playfield's own coordinates, after the renderer's scaling.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_CLEAR = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SUBMIT = new Set(['Enter']);
const CLEAR = new Set(['Backspace', 'Delete']);

export function createInput(target, toField) {
  let actions = 0;
  // The drag in progress, if any: the cells picked so far, in order.
  let dragging = false;

  window.addEventListener('keydown', (event) => {
    let handled = false;
    // Enter is both a confirm (start or restart) and a submit (spell the word): each set is
    // checked on its own, so it raises both flags and the loop decides which one applies.
    if (CONFIRM.has(event.code) && !event.repeat) {
      actions |= ACTION_CONFIRM;
      handled = true;
    }
    if (PAUSE.has(event.code) && !event.repeat) {
      actions |= ACTION_PAUSE;
      handled = true;
    }
    if (SUBMIT.has(event.code) && !event.repeat) {
      actions |= ACTION_SUBMIT;
      handled = true;
    }
    if (CLEAR.has(event.code) && !event.repeat) {
      actions |= ACTION_CLEAR;
      handled = true;
    }
    if (handled) event.preventDefault();
  });

  // A drag: press on a tile to start, move across neighbours to extend, release to finish.
  // The loop reads the drag through onDrag and the board decides what each cell does.
  const drag = { active: false, x: 0, y: 0, moved: false };
  target.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    drag.active = true;
    drag.x = point.x;
    drag.y = point.y;
    drag.moved = false;
    dragging = true;
  });
  target.addEventListener('pointermove', (event) => {
    if (!drag.active) return;
    const point = toField(event.clientX, event.clientY);
    drag.x = point.x;
    drag.y = point.y;
    drag.moved = true;
  });
  function endDrag() {
    drag.active = false;
    dragging = false;
  }
  target.addEventListener('pointerup', endDrag);
  target.addEventListener('pointercancel', endDrag);
  target.addEventListener('pointerleave', endDrag);

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Is the pointer down on the board right now, and where, in field coordinates. */
    dragPoint() {
      return drag.active ? { x: drag.x, y: drag.y, moved: drag.moved } : null;
    },
    /** True while a drag is in progress. */
    isDragging() {
      return dragging;
    },
    /** Queue a confirm (used by on-screen buttons). */
    confirm() {
      actions |= ACTION_CONFIRM;
    },
    /** Queue a submit (used by the on-screen SPELL button). */
    submit() {
      actions |= ACTION_SUBMIT;
    },
    /** Queue a clear (used by the on-screen CLEAR button). */
    clear() {
      actions |= ACTION_CLEAR;
    },
  };
}
