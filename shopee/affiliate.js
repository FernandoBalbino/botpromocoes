import axios from "axios";
import { generateSignature } from "./auth.js";

const BASE_URL = "https://open-api.affiliate.shopee.com.br/graphql";

export async function generateAffiliateLink(originalUrl) {
  const appId = process.env.SHOPEE_APP_ID;
  const secret = process.env.SHOPEE_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);

  const query = `mutation {\n    generateShortLink(input: {\n        originUrl: "${originalUrl}",\n        subIds: ["whatsapp-bot"]\n    }) {\n        shortLink\n    }\n}`;

  const payload = JSON.stringify({ query });
  const sign = generateSignature(appId, secret, timestamp, payload);

  const response = await axios.post(BASE_URL, payload, {
    headers: {
      Authorization: `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${sign}`,
      "Content-Type": "application/json",
    },
  });

  return response.data?.data?.generateShortLink?.shortLink || originalUrl;
}
