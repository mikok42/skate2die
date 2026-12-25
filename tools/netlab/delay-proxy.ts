import net from "node:net";

export type Delay = {
  /** Added to the round trip, in milliseconds. */
  readonly roundTripMs: number;
  /** Each way, a chunk may be held up to this much longer. */
  readonly jitterMs: number;
};

/**
 * A TCP proxy that holds every chunk back, like a longer cable. Chunks keep their order, as TCP does.
 * WebSocket rides on TCP, so this delays a whole Colyseus connection in both directions.
 */
export class DelayProxy {
  readonly #server: net.Server;
  readonly #delay: () => Delay;
  readonly #sockets = new Set<net.Socket>();
  #random = 1;

  constructor(target: { host: string; port: number }, delay: () => Delay) {
    this.#delay = delay;
    this.#server = net.createServer((client) => this.#join(client, target));
  }

  listen(port: number, host = "127.0.0.1"): Promise<void> {
    return new Promise((resolve) => this.#server.listen(port, host, resolve));
  }

  close(): void {
    for (const socket of this.#sockets) socket.destroy();
    this.#server.close();
  }

  /** Cuts every open connection, as pulling the cable would. */
  cut(): void {
    for (const socket of this.#sockets) socket.destroy();
  }

  #join(client: net.Socket, target: { host: string; port: number }): void {
    const server = net.connect(target.port, target.host);
    for (const socket of [client, server]) {
      socket.setNoDelay(true);
      this.#sockets.add(socket);
      socket.on("close", () => this.#sockets.delete(socket));
      socket.on("error", () => socket.destroy());
    }
    this.#pipe(client, server);
    this.#pipe(server, client);
    client.on("close", () => server.destroy());
    server.on("close", () => client.destroy());
  }

  #pipe(from: net.Socket, to: net.Socket): void {
    let lastDue = 0;
    from.on("data", (chunk) => {
      const { roundTripMs, jitterMs } = this.#delay();
      const due = Math.max(lastDue, performance.now() + roundTripMs / 2 + jitterMs * this.#next());
      lastDue = due;
      setTimeout(() => {
        if (!to.destroyed) to.write(chunk);
      }, Math.max(0, due - performance.now()));
    });
  }

  #next(): number {
    this.#random = (this.#random * 1103515245 + 12345) % 2147483648;
    return this.#random / 2147483648;
  }
}
