require("dotenv").config();
const { criarPix, consultarPagamento } = require("./mercadopago");
const fastify = require("fastify")({ logger: true });
const axios = require("axios");
const fs = require("fs");
const { createClient } = require("redis");

const EVOLUTION_URL = process.env.EVOLUTION_URL;
const INSTANCE = process.env.EVOLUTION_INSTANCE;
const API_KEY = process.env.EVOLUTION_API_KEY;

const redis = createClient({ url: process.env.REDIS_URL });

redis.connect();

// sessão dura 1 hora
const SESSION_TIME = 3600;

async function getState(number) {
  const state = await redis.get(`state:${number}`);
  return state || null;
}

async function setState(number, state) {
  await redis.setEx(`state:${number}`, SESSION_TIME, state);
}

async function getData(number) {
  const data = await redis.get(`data:${number}`);
  return data ? JSON.parse(data) : {};
}

async function setData(number, data) {
  await redis.setEx(`data:${number}`, SESSION_TIME, JSON.stringify(data));
}

async function clearSession(number) {
  await redis.del(`state:${number}`);
  await redis.del(`data:${number}`);
}

async function sendText(number, text) {
  await axios.post(
    `${EVOLUTION_URL}/message/sendText/${INSTANCE}`,
    { number, text },
    { headers: { apikey: API_KEY } },
  );
}

async function sendImage(number, base64, caption) {
  await axios.post(
    `${EVOLUTION_URL}/message/sendMedia/${INSTANCE}`,
    {
      number,
      mediatype: "image",
      mimetype: "image/jpeg",
      media: base64,
      caption,
    },
    { headers: { apikey: API_KEY } },
  );
}

fastify.get("/", async () => {
  return { status: "Servidor rodando" };
});

fastify.post("/webhook", async (request) => {
  const body = request.body;

  console.log("PAYLOAD:", JSON.stringify(body.data?.message, null, 2));

  try {
    const fromMe = body.data?.key?.fromMe;
    if (fromMe) return;

    const message = body.data?.message?.conversation || "";
    const isImage = !!body.data?.message?.imageMessage;
    const imageBase64 = body.data?.message?.base64 || null;

    if (!message && !isImage) return;

    const rawNumber = body.data.key.remoteJid || body.data.key.remoteJidAlt;
    const number = rawNumber.replace(/@.*$/, "");

    const nome = body.data.pushName || "Desconhecido";

    console.log("numero:", number);
    console.log("mensagem:", message);
    console.log("é imagem:", isImage);

    const state = await getState(number);

    // PRIMEIRO CONTATO
    if (!state) {
      await setState(number, "inicio");

      const boasVindasBase64 = fs
        .readFileSync(__dirname + "/foto.png")
        .toString("base64");

      await sendImage(
        number,
        boasVindasBase64,
        `Olá, ${nome}! 👋

Eu sou o Bot Surpresa 🎁

Comigo você pode enviar uma surpresa especial para alguém. Basta informar o nome da pessoa, enviar uma foto e escrever uma mensagem fofa e enviar o número dela. Eu entrego tudo automaticamente para essa pessoa no WhatsApp, junto com a sua mensagem 💌

Uma forma simples e divertida de surpreender alguém especial ❤️

Digite *1* para começar.`,
      );

      return;
    }

    // INICIO
    if (state === "inicio") {
      if (message.trim() === "1") {
        await setState(number, "aguardando_nome");

        await sendText(
          number,
          "Ótimo! 🎉\n\nQual é o *nome* da pessoa que vai receber a surpresa?",
        );
      } else {
        await sendText(number, "Digite *1* para começar.");
      }

      return;
    }

    // NOME
    if (state === "aguardando_nome") {
      if (!message.trim()) {
        await sendText(number, "Envie o *nome* da pessoa.");
        return;
      }

      await setData(number, { nome_destino: message.trim() });

      await setState(number, "aguardando_foto");

      await sendText(
        number,
        `Agora envie uma foto para a surpresa de ${message.trim()}`,
      );

      return;
    }

    // FOTO
    if (state === "aguardando_foto") {
      if (!isImage || !imageBase64) {
        await sendText(number, "Por favor, envie *apenas uma imagem*. 📸");
        return;
      }

      const data = await getData(number);

      data.foto = imageBase64;

      await setData(number, data);

      await setState(number, "aguardando_texto");

      await sendText(
        number,
        "Agora escreva a mensagem que você quer enviar. 💬",
      );

      return;
    }

    // TEXTO
    if (state === "aguardando_texto") {
      if (!message.trim()) {
        await sendText(number, "Envie a mensagem em texto.");
        return;
      }

      const data = await getData(number);

      data.texto = message.trim();

      await setData(number, data);

      await setState(number, "aguardando_numero");

      await sendText(
        number,
        "Mensagem salva! 💌\n\nAgora envie o *número do WhatsApp* da pessoa que vai receber a surpresa. 📱\n\nInclua o *código do país + DDD*, tudo junto e sem espaços.\n\nExemplo: *5511999999999*",
      );

      return;
    }

    // NUMERO
    if (state === "aguardando_numero") {
      const numeroDestino = message.replace(/\D/g, "");

      if (numeroDestino.length < 12) {
        await sendText(number, "Número inválido.");
        return;
      }

      const data = await getData(number);

      data.numero_destino = numeroDestino;

      await setData(number, data);

      await setState(number, "confirmacao");

      await sendText(
        number,
        `Confira:

👤 Para: ${data.nome_destino}
💬 Mensagem: ${data.texto}
📱 Número: ${numeroDestino}

Digite *1* para confirmar
Digite *2* para cancelar`,
      );

      return;
    }

    // CONFIRMAÇÃO
    if (state === "confirmacao") {
      if (message.trim() === "1") {
        const data = await getData(number);

        const pix = await criarPix(
          5.99,
          "Envio de surpresa",
          process.env.WEBHOOK_URL,
          number,
        );

        data.payment_id = pix.payment_id;
        data.pagador = number;

        await setData(number, data);

        // salva pagamento por 1 hora
        await redis.setEx(`payment:${pix.payment_id}`, 3600, number);

        await setState(number, "aguardando_pagamento");

        await sendText(
          number,
          "💳 Para enviar a surpresa pague *R$5,99* via PIX.",
        );

        await sendText(number, "📋 *PIX copia e cola:*");

        await sendText(number, pix.qr_code);

        await sendText(
          number,
          "Assim que o pagamento for confirmado, a surpresa será enviada automaticamente 🎁",
        );
      }

      if (message.trim() === "2") {
        await clearSession(number);

        await sendText(number, "Surpresa cancelada.");
      }

      return;
    }
  } catch (error) {
    console.error("Erro:", error.response?.data || error);
  }

  return { ok: true };
});

// WEBHOOK MERCADO PAGO
fastify.post("/mp-webhook", async (request) => {
  try {
    const body = request.body;

    if (body.type !== "payment") return { ok: true };

    const paymentId = body.data.id;

    console.log("Pagamento recebido:", paymentId);

    const payment = await consultarPagamento(paymentId);

    if (payment.status !== "approved") {
      console.log("Pagamento não aprovado ainda");
      return { ok: true };
    }

    const number = await redis.get(`payment:${paymentId}`);

    if (!number) {
      console.log("Pagamento não encontrado no Redis");
      return { ok: true };
    }

    const data = await getData(number);

    await sendImage(
      data.numero_destino,
      data.foto,
      `🎁 *Você recebeu uma surpresa!*

💛 *${data.nome_destino}*, alguém especial preparou isso para você:

"${data.texto}"

✨ Aproveite esse momento especial.`,
    );

    await sendText(
      number,
      "✅ Pagamento confirmado!\n\nSua surpresa foi enviada 🎉",
    );

    await clearSession(number);

    await redis.del(`payment:${paymentId}`);
  } catch (error) {
    console.error("Erro webhook MP:", error);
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
