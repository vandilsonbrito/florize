import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` in the HTML of the server, `true` once the JavaScript answers to the page. A submit button
 * stays disabled until then, or the browser would send the form and erase what was typed.
 */
export function useIsReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
