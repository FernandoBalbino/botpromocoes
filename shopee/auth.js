import crypto from "crypto";

export function generateSignature(appId, secret, timestamp, payload) {
  // SHA256 simples (não HMAC) conforme documentação
  const factor = `${appId}${timestamp}${payload}${secret}`;
  return crypto.createHash("sha256").update(factor).digest("hex");
}
