require("dotenv").config();

const fastify = require("fastify")({ logger: true });
const axios = require("axios");

const EVOLUTION_URL = process.env.EVOLUTION_URL;
const INSTANCE = process.env.EVOLUTION_INSTANCE;
const API_KEY = process.env.EVOLUTION_API_KEY;

fastify.get("/", async (request, reply) => {
  return { hello: "servidor rodando" };
});

fastify.post("/webhook", async (request, reply) => {
  const body = request.body;

  try {
    const fromMe = body.data?.key?.fromMe;
    if (fromMe) return;

    const message = body.data?.message?.conversation;
    if (!message) return;

    const rawNumber = body.data.key.remoteJid || body.data.key.remoteJidAlt;
    const number = rawNumber.replace(/@.*$/, "");

    console.log("numero destino:", number);
    console.log("mensagem:", message);
    console.log("webhook recebido:", body);

    if (message.toLowerCase() === "oi bot") {
      await axios.post(
        `${EVOLUTION_URL}/message/sendText/${INSTANCE}`,
        {
          number: number,
          text: "Olá! Como posso ajudar?",
        },
        {
          headers: {
            apikey: API_KEY,
          },
        },
      );
    }
  } catch (error) {
    console.error("Erro:", error.response?.data || error);
  }

  return { ok: true };
});

fastify.listen({ port: 3000 }, (err, address) => {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
  console.log(`Servidor rodando em ${address}`);
});
