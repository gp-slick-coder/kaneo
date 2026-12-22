import { sendAppWebhookDelivery } from "./send";

const PARALLEL_SENDERS = 4;
const MAX_PER_TICK = 50;

/**
 * Polls the delivery queue every second. A tick drains up to MAX_PER_TICK due
 * deliveries with a few parallel senders, so a burst still leaves within
 * seconds without one slow endpoint holding up the rest.
 */
export function startAppWebhookWorker() {
  let running: Promise<unknown> | null = null;
  let stopped = false;
  const drain = async () => {
    let sent = 0;
    const sender = async () => {
      while (!stopped && sent < MAX_PER_TICK) {
        if (!(await sendAppWebhookDelivery())) return;
        sent++;
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_SENDERS }, sender));
  };
  const tick = () => {
    if (running || stopped) return;
    running = drain()
      .catch(() => {
        // Database errors may embed payloads.
        console.error("App webhook delivery worker failed");
      })
      .finally(() => {
        running = null;
      });
  };
  const timer = setInterval(tick, 1_000);
  timer.unref();
  tick();
  return async () => {
    stopped = true;
    clearInterval(timer);
    await running;
  };
}
