import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export interface EncryptedEnvelope {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyId: string;
}

function encryptionKey() {
  const value = process.env.AGENTGUARD_ENCRYPTION_KEY;
  if (!value) throw new Error("AGENTGUARD_ENCRYPTION_KEY is not configured.");
  const key = /^[a-f0-9]{64}$/i.test(value)
    ? Buffer.from(value, "hex")
    : Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("AGENTGUARD_ENCRYPTION_KEY must contain 32 bytes.");
  return key;
}

function keyId(key: Buffer) {
  return createHash("sha256").update(key).digest("hex").slice(0, 16);
}

/** AES-256-GCM envelope encryption for server-side integration credentials. */
export function encryptJson(value: unknown): EncryptedEnvelope {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    keyId: keyId(key),
  };
}

export function decryptJson<T>(envelope: { ciphertext: string; iv: string; auth_tag: string; key_id: string }): T {
  const key = encryptionKey();
  if (keyId(key) !== envelope.key_id) throw new Error("Integration credential key version is not supported.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.iv, "base64"));
  decipher.setAuthTag(Buffer.from(envelope.auth_tag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, "base64")),
    decipher.final(),
  ]);
  return JSON.parse(plaintext.toString("utf8")) as T;
}
