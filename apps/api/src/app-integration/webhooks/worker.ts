import { sendAppWebhookDelivery } from "./send";

const MAX_SENDERS = 8;

/**
 * Polls the delivery queue every second. A sender takes one delivery after the
 * other until none is due, and each one it takes starts another sender, so a
 * burst still leaves within seconds while an idle instance polls only once.
 * Ticks don't wait for earlier senders: a slow endpoint must not keep the free
 * ones from picking up new deliveries.
 */
export function startAppWebhookWorker() {
  const senders = new Set<Promise<void>>();
  let stopped = false;
  const send = async () => {
    while (!stopped) {
      if (!(await sendAppWebhookDelivery(startSender))) return;
    }
  };
  const startSender = () => {
    if (stopped || senders.size >= MAX_SENDERS) return;
    const running: Promise<void> = send()
      .catch(() => {
        // Database errors may embed payloads.
        console.error("App webhook delivery worker failed");
      })
      .finally(() => {
        senders.delete(running);
      });
    senders.add(running);
  };
  const timer = setInterval(startSender, 1_000);
  timer.unref();
  startSender();
  return async () => {
    stopped = true;
    clearInterval(timer);
    await Promise.all(senders);
  };
}
