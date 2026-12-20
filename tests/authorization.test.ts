import { describe, expect, it, vi } from "vitest";
import { getAgentForIdentity, type GatewayIdentity } from "@/lib/server/gateway";
import { gatewayInputSchema } from "@/lib/server/validation";
import { agent, agentId, userId } from "./fixtures";

describe("authorization boundaries", () => {
  it("strips client-supplied status, rules, and privacy overrides", () => {
    const parsed = gatewayInputSchema.parse({
      agentId,
      action: "read",
      agentStatus: "active",
      globalKillSwitch: false,
      rules: { guardSpendingLimit: 999999 },
      privacy: { enabled: false },
    });
    expect(parsed).not.toHaveProperty("agentStatus");
    expect(parsed).not.toHaveProperty("rules");
    expect(parsed).not.toHaveProperty("privacy");
    expect(parsed).not.toHaveProperty("globalKillSwitch");
  });

  it("scopes agent lookup to the authenticated user", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: agent, error: null });
    const eq = vi.fn();
    const query = { select: vi.fn(), eq: vi.fn(), maybeSingle };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    const identity = { userId, db: { from: vi.fn().mockReturnValue(query) }, via: "user" } as unknown as GatewayIdentity;
    await expect(getAgentForIdentity(identity, agentId)).resolves.toEqual(agent);
    expect(query.eq).toHaveBeenCalledWith("id", agentId);
    expect(query.eq).toHaveBeenCalledWith("user_id", userId);
  });
});
