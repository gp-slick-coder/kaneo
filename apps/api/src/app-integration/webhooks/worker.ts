import { claimAppWebhookDelivery } from "./claim";
import { sendAppWebhookDelivery } from "./send";

const MAX_SENDERS = 8;

// Database errors may embed payloads.
const reportFailure = () => {
  console.error("App webhook delivery worker failed");
};

/**
 * Polls the delivery queue every second. One dispatcher per process claims the
 * due deliveries one at a time, so only one connection waits for the claim
 * lock, and hands each to its own send. A finished send wakes it again, so a
 * burst still leaves within seconds and a slow endpoint holds only its sender.
 */
export function startAppWebhookWorker() {
  const sending = new Set<Promise<void>>();
  let dispatching: Promise<void> | null = null;
  let wanted = false;
  let stopped = false;
  const dispatch = async () => {
    // A send that ends during a claim asks for another round.
    while (wanted && !stopped) {
      wanted = false;
      while (!stopped && sending.size < MAX_SENDERS) {
        const job = await claimAppWebhookDelivery();
        if (!job) break;
        const send: Promise<void> = sendAppWebhookDelivery(job)
          .catch(reportFailure)
          .finally(() => {
            sending.delete(send);
            wake();
          });
        sending.add(send);
      }
    }
  };
  const wake = () => {
    wanted = true;
    if (dispatching || stopped) return;
    dispatching = dispatch()
      .catch(reportFailure)
      .finally(() => {
        dispatching = null;
      });
  };
  const timer = setInterval(wake, 1_000);
  timer.unref();
  wake();
  return async () => {
    stopped = true;
    clearInterval(timer);
    // A claim under way may still add a send.
    await dispatching;
    await Promise.all(sending);
  };
}
