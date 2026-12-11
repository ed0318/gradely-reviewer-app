import { useState } from 'react';

/**
 * Adjusts this component's own state in the render where an input changed.
 *
 * The replacement for an effect whose only job is to reset or reseed state
 * when something else changes. An effect does it after the screen has already
 * been drawn with the old state, then draws again; this does it before
 * anything is drawn, so there is no frame showing the new input with the old
 * state. React re-runs the component at once, throwing the first pass away.
 *
 * Compared like an effect's dependency list (`Object.is`, item by item) but
 * not run on the first render: the state's own initial value is what a reset
 * would have set. `onChange` must only set this component's own state.
 */
export function useWhenChanged(deps: readonly unknown[], onChange: () => void) {
  const [seen, setSeen] = useState(deps);
  if (seen.length !== deps.length || deps.some((dep, i) => !Object.is(dep, seen[i]))) {
    setSeen(deps);
    onChange();
  }
}
