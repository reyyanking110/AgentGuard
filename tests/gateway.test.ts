import { describe, expect, it, vi } from "vitest";
import { authorizeGateway, type GatewayContext, type GatewayEffects } from "@/lib/server/gateway-core";
import { agent, agentId, rules, settings, userId } from "./fixtures";

const approvalId = "44444444-4444-4444-8444-444444444444";

function context(input: GatewayContext["input"] = { action: "read" }, overrides: Partial<GatewayContext> = {}): GatewayContext {
  return {
    agent,
    settings,
    rules,
    input,
    source: "mcp",
    requestId: "request-test",
    monthlySpend: 0,
    now: new Date("2026-12-20T12:00:00Z"),
    ...overrides,
  };
}

function effects(overrides: Partial<GatewayEffects> = {}): GatewayEffects {
  return {
    isNewRecipient: vi.fn().mockResolvedValue(false),
    createApproval: vi.fn().mockResolvedValue(approvalId),
    resolveApproval: vi.fn().mockResolvedValue("invalid"),
    findApprovedApproval: vi.fn().mockResolvedValue(null),
    recordRecipientAuthorization: vi.fn().mockResolvedValue(undefined),
    recordEvent: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("gateway enforcement", () => {
  it("immediately rejects requests when the global kill switch is active", async () => {
    const mock = effects();
    const result = await authorizeGateway(context({ action: "send", recipient: "new@example.com" }, { settings: { ...settings, global_kill_switch: true } }), mock);
    expect(result.decision).toBe("block");
    expect(result.reason).toContain("kill switch");
    expect(mock.isNewRecipient).not.toHaveBeenCalled();
    expect(mock.createApproval).not.toHaveBeenCalled();
    expect(mock.recordEvent).toHaveBeenCalledWith(expect.objectContaining({ status: "blocked" }));
  });

  it("blocks paused agents and permissions before allowing an action", async () => {
    const paused = await authorizeGateway(context({ action: "read" }, { agent: { ...agent, status: "paused" } }), effects());
    expect(paused.decision).toBe("block");
    const denied = await authorizeGateway(context({ action: "delete" }, { agent: { ...agent, permissions: ["read"] } }), effects());
    expect(denied.decision).toBe("block");
  });

  it("creates an approval with only redacted payload data", async () => {
    const createApproval = vi.fn().mockResolvedValue(approvalId);
    const mock = effects({ isNewRecipient: vi.fn().mockResolvedValue(true), createApproval });
    const result = await authorizeGateway(context({ action: "send", recipient: "new@example.com", data: "Card: 4242 4242 4242 4242" }), mock);
    expect(result.decision).toBe("review");
    expect(result.approvalId).toBe(approvalId);
    const approval = createApproval.mock.calls[0][0];
    expect(approval.redactedPayload).not.toContain("4242 4242 4242 4242");
    expect(approval.requestHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("consumes an approved request once and binds it to the request hash", async () => {
    const mock = effects({ isNewRecipient: vi.fn().mockResolvedValue(true), resolveApproval: vi.fn().mockResolvedValue("consumed") });
    const result = await authorizeGateway(context({ action: "send", recipient: "new@example.com", approvalId }), mock);
    expect(result.decision).toBe("allow");
    expect(mock.resolveApproval).toHaveBeenCalledWith(expect.objectContaining({ approvalId, userId, agentId }));
    expect(mock.recordRecipientAuthorization).toHaveBeenCalledWith(expect.objectContaining({ verified: true }));
  });

  it("uses the strictest enabled spending rule even when a disabled rule appears first", async () => {
    const disabled = { ...rules[0], enabled: false, config: { limit: 1 } };
    const enabled = { ...rules[0], id: "33333333-3333-4333-8333-333333333334", enabled: true, config: { limit: 5 } };
    const result = await authorizeGateway(context(
      { action: "purchase", amount: 10 },
      { rules: [disabled, enabled, ...rules.slice(1)] },
    ), effects());
    expect(result.decision).toBe("block");
    expect(result.reason).toContain("per-action limit");
  });

  it("consumes a matching approved request on an identical retry without an ID", async () => {
    const findApprovedApproval = vi.fn().mockResolvedValue(approvalId);
    const resolveApproval = vi.fn().mockResolvedValue("consumed");
    const mock = effects({
      isNewRecipient: vi.fn().mockResolvedValue(true),
      findApprovedApproval,
      resolveApproval,
    });
    const result = await authorizeGateway(context({ action: "send", recipient: "new@example.com" }), mock);
    expect(result.decision).toBe("allow");
    expect(findApprovedApproval).toHaveBeenCalledWith(expect.objectContaining({ userId, agentId }));
    expect(resolveApproval).toHaveBeenCalledWith(expect.objectContaining({ approvalId }));
  });

  it("fails closed when audit persistence cannot be verified", async () => {
    const mock = effects({ recordEvent: vi.fn().mockRejectedValue(new Error("database unavailable")) });
    const result = await authorizeGateway(context(), mock);
    expect(result.decision).toBe("block");
    expect(result.reason).toContain("could not verify");
  });
});
