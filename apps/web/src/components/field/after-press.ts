import { flushSync } from 'react-dom';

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
 *
 * With a click, the task runs when it arrives, before what it does: the form that it sends must
 * already show the error. Without one, as when the mouse is released elsewhere, it runs right after.
 */
export function runAfterPress(task: () => void) {
  if (!isPressed) return task();

  let isDone = false;
  function run() {
    if (isDone) return;
    isDone = true;
    document.removeEventListener('click', run, true);
    END_EVENTS.forEach((name) => document.removeEventListener(name, runLater, true));
    flushSync(task);
  }
  /** `click` comes after `mouseup`, in the same turn of the browser. */
  function runLater() {
    setTimeout(run);
  }
  document.addEventListener('click', run, true);
  END_EVENTS.forEach((name) => document.addEventListener(name, runLater, true));
}
