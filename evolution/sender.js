import axios from "axios";

const EVO_URL = process.env.EVOLUTION_URL;
const EVO_KEY = process.env.EVOLUTION_API_KEY;
const INSTANCE = process.env.EVOLUTION_INSTANCE;
const GROUP_JID = process.env.GROUP_JID;

export async function sendProductToGroup(product, affiliateLink) {
  const priceMin = parseFloat(product.priceMin);
  const priceMax = parseFloat(product.priceMax);
  const hasDiscount = priceMax > priceMin;

  const priceFormatted = priceMin.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  const priceMaxFormatted = priceMax.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const link = affiliateLink || product.offerLink;

  let caption = `*${product.productName}*\n\n`;

  if (hasDiscount) {
    caption += `De: ${priceMaxFormatted} | Por: *${priceFormatted}*\n\n`;
  } else {
    caption += `Por: *${priceFormatted}*\n\n`;
  }

  caption += `Link: ${link}`;

  await axios.post(
    `${EVO_URL}/message/sendMedia/${INSTANCE}`,
    {
      number: GROUP_JID,
      mediatype: "image",
      media: product.imageUrl,
      caption,
    },
    { headers: { apikey: EVO_KEY } },
  );

  console.log(`✅ Enviado: ${product.productName}`);
}
