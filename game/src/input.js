// Keyboard and pointer input. One-shot presses (start, restart, pause, end day, tool picks,
// selection moves) are queued and taken once by the loop, so a press between two frames is
// never lost and never counted twice. Pointer positions arrive in logical garden coordinates
// through the toLogical mapping the renderer owns.

import {
  TOOL_HARVEST, TOOL_SEED_MOONPETAL, TOOL_SEED_STARMELON, TOOL_SEED_SUNBERRY, TOOL_WATER,
} from './world.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TOOL_KEYS = new Map([
  ['Digit1', TOOL_SEED_MOONPETAL],
  ['Digit2', TOOL_SEED_SUNBERRY],
  ['Digit3', TOOL_SEED_STARMELON],
  ['Digit4', TOOL_WATER],
  ['Digit5', TOOL_HARVEST],
  ['KeyW', TOOL_WATER],
  ['KeyH', TOOL_HARVEST],
]);

export function createInput(target, toLogical) {
  let actions = 0;
  let toolPick = null;
  let moveX = 0;
  let moveY = 0;
  let clicks = [];
  let pointer = { x: -1, y: -1, inside: false };

  function keydown(event) {
    if (TOOL_KEYS.has(event.code)) {
      if (!event.repeat) toolPick = TOOL_KEYS.get(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyN') {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (event.code === 'ArrowLeft' && !event.repeat) moveX -= 1;
    else if (event.code === 'ArrowRight' && !event.repeat) moveX += 1;
    else if (event.code === 'ArrowUp' && !event.repeat) moveY -= 1;
    else if (event.code === 'ArrowDown' && !event.repeat) moveY += 1;
    else return;
    event.preventDefault();
  }

  window.addEventListener('keydown', keydown);
  // A key released while the tab is hidden never sends keyup; nothing here is held, so a blur
  // only needs to forget the pointer.
  window.addEventListener('blur', () => {
    pointer.inside = false;
  });

  function updatePointer(event) {
    pointer = { ...toLogical(event.clientX, event.clientY), inside: true };
  }
  target.addEventListener('pointermove', updatePointer);
  target.addEventListener('pointerdown', (event) => {
    updatePointer(event);
    clicks.push({ x: pointer.x, y: pointer.y });
  });
  target.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });

  return {
    /** The pointer's logical position, or inside false when it has left the canvas. */
    pointer() {
      return pointer;
    },
    /** Clicks since the last call, in logical coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    /** The one-shot action flags since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest tool key pressed since the last call, or null. */
    takeToolPick() {
      const taken = toolPick;
      toolPick = null;
      return taken;
    },
    /** Arrow-key steps since the last call, as { dx, dy }. */
    takeSelectionMove() {
      const taken = { dx: moveX, dy: moveY };
      moveX = 0;
      moveY = 0;
      return taken;
    },
  };
}
