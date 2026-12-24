/**
 * Lightweight in-process Server-Sent Events (SSE) hub for realtime updates.
 * Broadcasts small invalidation hints so connected browsers refresh immediately
 * after captions, votes, deletions, or newly published memes.
 */
export function createEventHub() {
  const clients = new Set();

  return {
    handler(req, res) {
      res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders?.();
      res.write('event: connected\ndata: {"ok":true}\n\n');

      const client = res;
      clients.add(client);

      const keepAlive = setInterval(() => {
        try {
          client.write(': keepalive\n\n');
        } catch {
          clearInterval(keepAlive);
          clients.delete(client);
        }
      }, 25_000);
      keepAlive.unref?.();

      req.on('close', () => {
        clearInterval(keepAlive);
        clients.delete(client);
      });
    },

    broadcast(event) {
      if (clients.size === 0) return;
      const payload = `event: update\ndata: ${JSON.stringify({ ...event, ts: Date.now() })}\n\n`;
      for (const client of clients) {
        try {
          client.write(payload);
        } catch {
          clients.delete(client);
        }
      }
    },

    close() {
      for (const client of clients) {
        try {
          client.end();
        } catch {
          // ignore
        }
      }
      clients.clear();
    },
  };
}
