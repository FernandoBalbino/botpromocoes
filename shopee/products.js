import axios from "axios";
import { generateSignature } from "./auth.js";

const BASE_URL = "https://open-api.affiliate.shopee.com.br/graphql";

export async function getDiscountedProducts() {
  const appId = process.env.SHOPEE_APP_ID;
  const secret = process.env.SHOPEE_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);

  const query = `{\n  productOfferV2(listType: 0, sortType: 2, page: 1, limit: 50) {\n    nodes {\n      itemId\n      productName\n      imageUrl\n      priceMin\n      priceMax\n      shopName\n      productLink\n      offerLink\n      ratingStar\n      sales\n    }\n  }\n}`;

  const payload = JSON.stringify({ query });
  const sign = generateSignature(appId, secret, timestamp, payload);

  const response = await axios.post(BASE_URL, payload, {
    headers: {
      Authorization: `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${sign}`,
      "Content-Type": "application/json",
    },
  });

  return response.data?.data?.productOfferV2?.nodes || [];
}
