import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { HttpError } from "@/lib/server/auth";
import { authorizeWithIdentity, getGatewayIdentity } from "@/lib/server/gateway";
import { mapActivity, mapAgent, type ActivityRow, type AgentRow } from "@/lib/server/models";
import { gatewayInputSchema } from "@/lib/server/validation";

const protocolVersions = ["2024-11-05", "2025-03-26"];
const tools = [
  {
    name: "agentguard.list_agents",
    description: "List agents visible to the authenticated user or virtual key.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "agentguard.get_activity",
    description: "Read sanitized AgentGuard activity events.",
    inputSchema: { type: "object", properties: { limit: { type: "number", minimum: 1, maximum: 100 } } },
  },
  {
    name: "agentguard.perform_action",
    description: "Authorize an action through AgentGuard. No external provider action is executed by this tool.",
    inputSchema: {
      type: "object",
      properties: {
        agentId: { type: "string", format: "uuid" },
        action: { type: "string", enum: ["read", "send", "delete", "purchase", "access"] },
        amount: { type: "number", minimum: 0 },
        recipient: { type: "string", format: "email" },
        data: { type: "string" },
        approvalId: { type: "string", format: "uuid" },
      },
      required: ["action"],
    },
  },
];

type RpcId = string | number | null;

function result(id: RpcId, value: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id, result: value });
}

function rpcError(id: RpcId, code: number, message: string, data?: unknown, status = 200) {
  return NextResponse.json({ jsonrpc: "2.0", id, error: { code, message, ...(data !== undefined ? { data } : {}) } }, { status });
}

function asError(error: unknown, id: RpcId) {
  if (error instanceof HttpError) {
    const auth = ["AUTH_REQUIRED", "INVALID_GATEWAY_KEY"].includes(error.code);
    return rpcError(id, auth ? -32001 : -32002, error.message, { code: error.code }, auth ? 401 : error.status);
  }
  return rpcError(id, -32603, "The MCP request could not be completed.");
}

function toolResult(id: RpcId, value: unknown, isError = false) {
  return result(id, {
    content: [{ type: "text", text: JSON.stringify(value) }],
    structuredContent: value,
    ...(isError ? { isError: true } : {}),
  });
}

export async function POST(request: Request) {
  let body: { jsonrpc?: string; id?: RpcId; method?: string; params?: unknown };
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  const id = body.id ?? null;
  if (body.jsonrpc !== "2.0" || !body.method) return rpcError(id, -32600, "Invalid Request");

  try {
    const identity = await getGatewayIdentity(request);
    if (body.method === "notifications/initialized") return NextResponse.json(null, { status: 202 });
    if (body.method === "initialize") {
      const params = body.params as { protocolVersion?: string } | undefined;
      const requested = params?.protocolVersion;
      return result(id, {
        protocolVersion: requested && protocolVersions.includes(requested) ? requested : protocolVersions[1],
        capabilities: { tools: {} },
        serverInfo: { name: "AgentGuard", version: "1.0.0" },
        instructions: "AgentGuard authorizes requests. External provider execution is not performed by this gateway.",
      });
    }
    if (body.method === "ping") return result(id, {});
    if (body.method === "tools/list") return result(id, { tools });
    if (body.method !== "tools/call") return rpcError(id, -32601, "Method not found");

    const params = body.params as { name?: string; arguments?: Record<string, unknown> } | undefined;
    if (!params?.name) return rpcError(id, -32602, "Tool name is required");
    if (params.name === "agentguard.list_agents") {
      let query = identity.db.from("agentguard_agents").select("*").eq("user_id", identity.userId);
      if (identity.agent) query = query.eq("id", identity.agent.id);
      const { data, error: dbError } = await query.order("created_at", { ascending: false });
      if (dbError) throw new HttpError(500, "DATABASE_ERROR", "Agents could not be loaded.");
      return toolResult(id, { agents: (data || []).map((row) => mapAgent(row as AgentRow)) });
    }
    if (params.name === "agentguard.get_activity") {
      const args = params.arguments || {};
      const limit = Math.min(100, Math.max(1, Number(args.limit) || 20));
      let query = identity.db.from("agentguard_activity_events").select("*").eq("user_id", identity.userId);
      if (identity.agent) query = query.eq("agent_id", identity.agent.id);
      const { data, error: dbError } = await query.order("created_at", { ascending: false }).limit(limit);
      if (dbError) throw new HttpError(500, "DATABASE_ERROR", "Activity could not be loaded.");
      return toolResult(id, { activities: (data || []).map((row) => mapActivity(row as ActivityRow)) });
    }
    if (params.name === "agentguard.perform_action") {
      const input = gatewayInputSchema.parse({
        ...(params.arguments || {}),
        ...(identity.agent ? { agentId: identity.agent.id } : {}),
      });
      const decision = await authorizeWithIdentity(identity, input, "mcp", randomUUID());
      return toolResult(id, { ...decision, externalActionExecuted: false }, decision.decision === "block");
    }
    return rpcError(id, -32602, "Unknown tool");
  } catch (caught) {
    return asError(caught, id);
  }
}
