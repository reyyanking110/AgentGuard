import { describe, expect, it } from "vitest";
import { evaluateGuardrail, type GuardRequest } from "@/lib/guard";
import { defaultPrivacySettings } from "@/lib/server/defaults";

const rules = { guardSpendingLimit: 20, requireApproval: true, reviewDeletes: true };
const base: GuardRequest = {
  agentName: "Test Agent",
  agentStatus: "active",
  action: "read",
  allowedActions: ["read", "send"],
  privacy: defaultPrivacySettings,
};

describe("server-side permission policy", () => {
  it("allows an action included in the agent permissions", () => {
    expect(evaluateGuardrail(base, rules).decision).toBe("allow");
  });

  it("denies an action outside the agent permissions", () => {
    const result = evaluateGuardrail({ ...base, action: "delete" }, rules);
    expect(result.decision).toBe("block");
    expect(result.reason).toContain("does not have");
  });

  it("denies paused and revoked agents", () => {
    expect(evaluateGuardrail({ ...base, agentStatus: "paused" }, rules).decision).toBe("block");
    expect(evaluateGuardrail({ ...base, agentStatus: "revoked" }, rules).decision).toBe("block");
  });

  it("enforces per-action and monthly purchase budgets", () => {
    const purchase: GuardRequest = { ...base, action: "purchase", amount: 20, allowedActions: ["purchase"], monthlySpend: 0, monthlySpendLimit: 200 };
    expect(evaluateGuardrail(purchase, rules).decision).toBe("allow");
    expect(evaluateGuardrail({ ...purchase, amount: 21 }, rules).decision).toBe("block");
    expect(evaluateGuardrail({ ...purchase, monthlySpend: 190 }, rules).decision).toBe("block");
  });

  it("requires review for new recipients and deletions", () => {
    expect(evaluateGuardrail({ ...base, action: "send", recipient: "new@example.com", requiresApproval: true }, rules).decision).toBe("review");
    expect(evaluateGuardrail({ ...base, action: "delete", allowedActions: ["delete"] }, rules).decision).toBe("review");
  });

  it("gives the global kill switch precedence over every other rule", () => {
    const result = evaluateGuardrail({ ...base, globalKillSwitch: true, agentStatus: "revoked" }, rules);
    expect(result.decision).toBe("block");
    expect(result.reason).toContain("global AgentGuard kill switch");
  });
});
