import { afterEach, describe, expect, it } from "vitest";
import { decryptJson, encryptJson } from "@/lib/server/encryption";

const originalKey = process.env.AGENTGUARD_ENCRYPTION_KEY;
afterEach(() => {
  if (originalKey === undefined) delete process.env.AGENTGUARD_ENCRYPTION_KEY;
  else process.env.AGENTGUARD_ENCRYPTION_KEY = originalKey;
});

describe("integration credential encryption", () => {
  it("round-trips a server envelope without storing plaintext in its fields", () => {
    process.env.AGENTGUARD_ENCRYPTION_KEY = "a".repeat(64);
    const envelope = encryptJson({ accessToken: "test-token", refreshToken: null });
    expect(envelope.ciphertext).not.toContain("test-token");
    expect(envelope.iv).toBeTruthy();
    expect(envelope.authTag).toBeTruthy();
    expect(decryptJson<{ accessToken: string }>({
      ciphertext: envelope.ciphertext,
      iv: envelope.iv,
      auth_tag: envelope.authTag,
      key_id: envelope.keyId,
    })).toEqual({ accessToken: "test-token", refreshToken: null });
  });

  it("rejects tampered ciphertext", () => {
    process.env.AGENTGUARD_ENCRYPTION_KEY = "b".repeat(64);
    const envelope = encryptJson({ secret: "value" });
    const tampered = Buffer.from(envelope.ciphertext, "base64");
    tampered[0] ^= 1;
    expect(() => decryptJson({
      ciphertext: tampered.toString("base64"),
      iv: envelope.iv,
      auth_tag: envelope.authTag,
      key_id: envelope.keyId,
    })).toThrow();
  });
});
