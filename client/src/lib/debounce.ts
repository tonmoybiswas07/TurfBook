"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Debounced one-shot action (Stage 7): coalesces rapid triggers — such as
 * typing in a search box — into a single callback after `delay` ms of quiet.
 *
 * The pending callback is captured fresh on every `schedule()` call, so it
 * always closes over the latest state (no stale closures), and the timer is
 * cancelled on unmount so a remounted component (filter panels are keyed by
 * their query string) never commits an outdated search.
 */
export function useDebouncedAction(delay = 350) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Drops any pending action without running it. */
  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** (Re)starts the timer; the previous pending action is discarded. */
  const schedule = useCallback(
    (run: () => void) => {
      cancel();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        run();
      }, delay);
    },
    [cancel, delay],
  );

  // Unmount cleanup: never fire into a component that is gone.
  useEffect(() => cancel, [cancel]);

  return { schedule, cancel };
}
