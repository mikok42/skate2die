import { startGameServer } from "./game-server.ts";

/** Only this computer can connect unless HOST says otherwise. */
const { HOST: host = "127.0.0.1", PORT = "2567" } = process.env;

const { port } = await startGameServer({ host, port: Number(PORT) });
console.log(`Skate2Die server is ready at http://${host}:${port}`);
