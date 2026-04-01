import Fastify from "fastify";
import "dotenv/config";
import { startScanner } from "./jobs/scanner.js"; // sem o ./src/

const app = Fastify({ logger: true });

app.get("/health", async () => ({ status: "ok" }));

const start = async () => {
  await app.listen({ port: 3000 });
  console.log("🚀 Bot rodando na porta 3000");
  startScanner();
};

start();
