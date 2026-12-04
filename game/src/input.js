// Keyboard and mouse input for Stellar Drift Expedition.
// input.js only tracks what the player is doing — which keys are held, where the
// mouse is, what was clicked — and hands the game a clean snapshot each frame.

import {
  KEY_THRUST_UP, KEY_THRUST_DOWN, KEY_THRUST_LEFT, KEY_THRUST_RIGHT,
} from './config.js';

/** Create an input tracker bound to the canvas and the window. */
export function createInputTracker(canvas) {
  const tracker = {
    keys: new Set(),
    mouse: { x: 0, y: 0, inside: false },
    clicked: null, // { x, y } in canvas pixels, consumed by the game each frame
    scanPressed: false, // E pressed this frame
    dismissPressed: false, // E or click while a modal is open
    restartPressed: false, // R pressed this frame
    helpPressed: false, // H toggles the help overlay
  };

  const isThrustKey = (code) => [
    ...KEY_THRUST_UP, ...KEY_THRUST_DOWN, ...KEY_THRUST_LEFT, ...KEY_THRUST_RIGHT,
  ].includes(code);

  window.addEventListener('keydown', (event) => {
    if (isThrustKey(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    tracker.keys.add(event.code);
    if (event.code === 'KeyE') tracker.scanPressed = true;
    if (event.code === 'KeyR') tracker.restartPressed = true;
    if (event.code === 'KeyH') tracker.helpPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    tracker.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    tracker.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    tracker.mouse.x = event.clientX - rect.left;
    tracker.mouse.y = event.clientY - rect.top;
    tracker.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    tracker.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    tracker.clicked = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      button: event.button,
    };
  });

  return tracker;
}

/** Thrust direction from the held keys, as a unit vector (or null when idle). */
export function readThrustDirection(tracker) {
  let x = 0;
  let y = 0;
  if (tracker.keys.has('KeyW') || tracker.keys.has('ArrowUp')) y -= 1;
  if (tracker.keys.has('KeyS') || tracker.keys.has('ArrowDown')) y += 1;
  if (tracker.keys.has('KeyA') || tracker.keys.has('ArrowLeft')) x -= 1;
  if (tracker.keys.has('KeyD') || tracker.keys.has('ArrowRight')) x += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

/** Clear the one-frame presses after the game has read them. */
export function consumeFramePresses(tracker) {
  tracker.scanPressed = false;
  tracker.restartPressed = false;
  tracker.helpPressed = false;
  tracker.clicked = null;
}
