import { describe, expect, it } from "vitest";
import { redactSensitiveData } from "@/lib/guard";
import { sampleRedactionPayload } from "@/lib/data";
import { defaultPrivacySettings } from "@/lib/server/defaults";

describe("sensitive data redaction", () => {
  it("masks cards, CNICs, passwords, and identity documents without returning raw values", () => {
    const result = redactSensitiveData(sampleRedactionPayload);
    expect(result.redacted).not.toContain("4242 4242 4242 4242");
    expect(result.redacted).not.toContain("35202-1234567-1");
    expect(result.redacted).not.toContain("agentguard-demo");
    expect(result.redacted).not.toContain("P1234567");
    expect(result.findings.map((finding) => finding.type)).toEqual(expect.arrayContaining(["card", "cnic", "password", "id"]));
    expect(JSON.stringify(result.findings)).not.toContain("4242 4242 4242 4242");
  });

  it("masks quoted and unquoted passwords containing spaces", () => {
    const quoted = redactSensitiveData('Password: "two secret words"', defaultPrivacySettings);
    const unquoted = redactSensitiveData("Password: two secret words", defaultPrivacySettings);
    expect(quoted.redacted).not.toContain("two secret words");
    expect(unquoted.redacted).not.toContain("two secret words");
  });

  it("honors disabled masking and individual field settings", () => {
    const disabled = redactSensitiveData(sampleRedactionPayload, { ...defaultPrivacySettings, enabled: false });
    expect(disabled.redacted).toBe(sampleRedactionPayload);
    expect(disabled.findings).toHaveLength(0);
    const cardsOnly = redactSensitiveData(sampleRedactionPayload, { ...defaultPrivacySettings, cnic: false, password: false, id: false });
    expect(cardsOnly.redacted).not.toContain("4242 4242 4242 4242");
    expect(cardsOnly.redacted).toContain("35202-1234567-1");
  });
});
