import { NextResponse } from "next/server";
import { requireServiceClient, requireUser, routeError, HttpError } from "@/lib/server/auth";

export async function GET() {
  try {
    const { user } = await requireUser();
    const service = requireServiceClient();
    // Select metadata only; ciphertext, IV, tags, and tokens are never returned.
    const { data, error } = await service.from("agentguard_integration_credentials").select("id, provider, scopes, status, created_at, updated_at, agent_id")
      .eq("user_id", user.id).eq("provider", "google").order("created_at", { ascending: false });
    if (error) throw new HttpError(500, "DATABASE_ERROR", "Integration metadata could not be loaded.");
    return NextResponse.json({ connections: data || [] });
  } catch (error) {
    return routeError(error);
  }
}
