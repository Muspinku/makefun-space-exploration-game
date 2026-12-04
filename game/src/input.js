// Keyboard and mouse input. Held keys give a steering direction; one-shot
// presses (scan, pause, confirm) are queued as flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// Mouse clicks pick a navigation target on the map.

export const ACTION_SCAN = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CONFIRM = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const BRAKE = new Set(['Space']);
const SCAN = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Enter', 'Space']);

export function createInput(canvas) {
  const state = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    brake: false,
    actions: 0,
    /** The last mouse position, in canvas pixels. */
    mouseX: 0,
    mouseY: 0,
    /** A click waiting to be consumed, in canvas pixels, or null. */
    click: null,
    /** Whether the mouse is over the canvas right now. */
    hover: false,
  };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) state.up = true;
    if (DOWN.has(event.code)) state.down = true;
    if (LEFT.has(event.code)) state.left = true;
    if (RIGHT.has(event.code)) state.right = true;
    if (BOOST.has(event.code)) state.boost = true;
    if (BRAKE.has(event.code)) {
      state.brake = true;
      event.preventDefault();
    }
    if (SCAN.has(event.code)) state.actions |= ACTION_SCAN;
    if (PAUSE.has(event.code)) state.actions |= ACTION_PAUSE;
    if (CONFIRM.has(event.code)) state.actions |= ACTION_CONFIRM;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) state.up = false;
    if (DOWN.has(event.code)) state.down = false;
    if (LEFT.has(event.code)) state.left = false;
    if (RIGHT.has(event.code)) state.right = false;
    if (BOOST.has(event.code)) state.boost = false;
    if (BRAKE.has(event.code)) state.brake = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = event.clientX - rect.left;
    state.mouseY = event.clientY - rect.top;
    state.hover = true;
  });
  canvas.addEventListener('pointerleave', () => {
    state.hover = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  return state;
}

/** Takes and clears the queued one-shot actions. */
export function takeActions(input) {
  const actions = input.actions;
  input.actions = 0;
  return actions;
}

/** Takes and clears a waiting click, or null. */
export function takeClick(input) {
  const click = input.click;
  input.click = null;
  return click;
}
