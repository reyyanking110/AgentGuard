import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/mcp/route";
import { authorizeWithIdentity, getGatewayIdentity } from "@/lib/server/gateway";
import { agentId, userId } from "./fixtures";

vi.mock("@/lib/server/gateway", () => ({
  getGatewayIdentity: vi.fn(),
  authorizeWithIdentity: vi.fn(),
}));

const identity = { userId, via: "user" as const, db: {}, service: {} };
const mockedIdentity = vi.mocked(getGatewayIdentity);
const mockedAuthorize = vi.mocked(authorizeWithIdentity);

function request(body: unknown) {
  return new Request("http://localhost/api/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  mockedIdentity.mockReset().mockResolvedValue(identity as never);
  mockedAuthorize.mockReset();
});

describe("MCP JSON-RPC gateway", () => {
  it("initializes a compatible protocol session", async () => {
    const response = await POST(request({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }));
    const body = await response.json();
    expect(body.jsonrpc).toBe("2.0");
    expect(body.result.protocolVersion).toBe("2025-03-26");
    expect(body.result.serverInfo.name).toBe("AgentGuard");
  });

  it("lists the authorization tools", async () => {
    const response = await POST(request({ jsonrpc: "2.0", id: 2, method: "tools/list" }));
    const body = await response.json();
    expect(body.result.tools.map((tool: { name: string }) => tool.name)).toEqual(expect.arrayContaining(["agentguard.perform_action"]));
  });

  it("returns authorization decisions without claiming external execution", async () => {
    mockedAuthorize.mockResolvedValue({
      decision: "allow",
      reason: "Allowed by test policy",
      redactedData: "",
      findings: [],
      activity: "Test agent was allowed to read your data.",
    } as never);
    const response = await POST(request({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "agentguard.perform_action", arguments: { agentId, action: "read" } },
    }));
    const body = await response.json();
    expect(body.result.structuredContent.externalActionExecuted).toBe(false);
    expect(body.result.structuredContent.decision).toBe("allow");
  });
});
