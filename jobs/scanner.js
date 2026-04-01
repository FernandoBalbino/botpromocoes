import cron from "node-cron";
import { getDiscountedProducts } from "../shopee/products.js";
import { sendProductToGroup } from "../evolution/sender.js";

const sentProducts = new Set();
const queue = []; // fila de produtos para enviar
let isSending = false;

export function startScanner() {
  console.log("🔍 Scanner iniciado");

  // Busca novos produtos a cada 60 minutos
  runScan();
  cron.schedule("*/60 * * * *", runScan);

  // Envia 1 produto da fila a cada 10 minutos
  cron.schedule("*/10 * * * *", sendNext);
}

async function runScan() {
  console.log(`[${new Date().toLocaleTimeString()}] Buscando produtos...`);

  try {
    const products = await getDiscountedProducts();
    let novos = 0;

    for (const product of products) {
      if (
        !sentProducts.has(product.itemId) &&
        !queue.find((p) => p.itemId === product.itemId)
      ) {
        queue.push(product);
        novos++;
      }
    }

    console.log(
      `✅ ${novos} novos produtos adicionados à fila | Fila atual: ${queue.length}`,
    );
  } catch (err) {
    console.error("Erro no scan:", err.message);
  }
}

async function sendNext() {
  if (queue.length === 0) {
    console.log("📭 Fila vazia, nada a enviar");
    return;
  }

  if (isSending) return;
  isSending = true;

  const product = queue.shift(); // pega o primeiro da fila

  try {
    await sendProductToGroup(product);
    sentProducts.add(product.itemId);
    console.log(
      `📤 Enviado: ${product.productName} | Fila restante: ${queue.length}`,
    );
  } catch (err) {
    console.error(`Erro ao enviar ${product.productName}:`, err.message);
  } finally {
    isSending = false;
  }
}
