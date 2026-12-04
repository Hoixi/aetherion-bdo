import { createPublicKey, verify } from "node:crypto";
export function verifyDiscordSignature(body: string, signature: string, timestamp: string, publicKey: string) {
  if (!/^[a-f0-9]{128}$/i.test(signature) || !/^[a-f0-9]{64}$/i.test(publicKey) || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  try {
    const key = createPublicKey({ key: Buffer.from("302a300506032b6570032100" + publicKey, "hex"), type: "spki", format: "der" });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signature, "hex"));
  } catch { return false; }
}
