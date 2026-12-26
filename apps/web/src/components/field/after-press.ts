/** A press can end without `mouseup`: a drag or the menu takes it, and a key shows it is over. */
const END_EVENTS = ['mouseup', 'dragend', 'contextmenu', 'keydown'];

let isPressed = false;

// The mouse events, and not the pointer ones: a touch only moves the focus at `mousedown`.
if (typeof document !== 'undefined') {
  document.addEventListener('mousedown', () => (isPressed = true), true);
  END_EVENTS.forEach((name) => document.addEventListener(name, () => (isPressed = false), true));
}

/**
 * Runs the task at once, or after the click or the touch in progress. What the task takes from the
 * screen or adds to it would move the button under the pointer, and the click would be lost.
 */
export function runAfterPress(task: () => void) {
  if (!isPressed) return task();

  function run() {
    END_EVENTS.forEach((name) => document.removeEventListener(name, run, true));
    // `click` comes after `mouseup`: wait for it.
    setTimeout(task);
  }
  END_EVENTS.forEach((name) => document.addEventListener(name, run, true));
}
