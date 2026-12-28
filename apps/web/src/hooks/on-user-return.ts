/**
 * Timers pause while a device sleeps. Runs `check` once the user or the network
 * is back, and returns a function that stops listening.
 */
export function onUserReturn(check: () => void) {
  function run() {
    if (document.visibilityState !== "hidden") check();
  }

  document.addEventListener("visibilitychange", run);
  window.addEventListener("online", run);
  return () => {
    document.removeEventListener("visibilitychange", run);
    window.removeEventListener("online", run);
  };
}
