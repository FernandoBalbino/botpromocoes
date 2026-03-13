const { MercadoPagoConfig, Payment } = require("mercadopago");

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN,
});

const payment = new Payment(client);

async function criarPix(valor, descricao, webhookUrl, externalRef) {
  const response = await payment.create({
    body: {
      transaction_amount: valor,
      description: descricao,
      payment_method_id: "pix",

      notification_url: webhookUrl,

      external_reference: externalRef,

      statement_descriptor: "BOT SURPRESA",

      payer: {
        email: `${externalRef}@botsurpresa.com`,
      },

      additional_info: {
        items: [
          {
            id: "SURPRESA01",
            title: "Envio de Surpresa WhatsApp",
            description: "Entrega de mensagem surpresa com foto",
            category_id: "services",
            quantity: 1,
            unit_price: valor,
          },
        ],
      },
    },
  });

  const data = response.point_of_interaction.transaction_data;

  return {
    payment_id: response.id,
    qr_code: data.qr_code,
    qr_code_base64: data.qr_code_base64,
  };
}

async function consultarPagamento(paymentId) {
  const response = await payment.get({
    id: paymentId,
  });

  return response;
}

module.exports = {
  criarPix,
  consultarPagamento,
};
