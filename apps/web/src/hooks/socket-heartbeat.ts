const PING = JSON.stringify({ type: "ping" });
const PONG = JSON.stringify({ type: "pong" });
const PONG_TIMEOUT_MS = 10_000;

/**
 * Keeps a socket alive and notices when it is dead. After a laptop sleeps or a
 * network changes, a browser can report a socket as open long after the
 * connection is gone, so only a missing reply reveals it.
 */
export function startSocketHeartbeat(socket: WebSocket, intervalMs: number) {
  // An older API never replies. Expect replies only once one has arrived.
  let replies = false;
  let deadline: ReturnType<typeof setTimeout> | null = null;

  function clearDeadline() {
    if (deadline !== null) clearTimeout(deadline);
    deadline = null;
  }

  function drop() {
    socket.close();
    // The browser may report the close much later, so handle it now.
    socket.onclose?.(new CloseEvent("close"));
  }

  function ping() {
    if (socket.readyState !== WebSocket.OPEN) return;
    socket.send(PING);
    if (replies) deadline ??= setTimeout(drop, PONG_TIMEOUT_MS);
  }

  const interval = setInterval(ping, intervalMs);
  ping();

  return {
    ping,
    /** Any frame proves the connection works. Returns true for a pong. */
    receive(data: unknown) {
      clearDeadline();
      if (data !== PONG) return false;
      replies = true;
      return true;
    },
    stop() {
      clearInterval(interval);
      clearDeadline();
    },
  };
}
