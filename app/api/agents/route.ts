import { NextResponse } from "next/server";
import { registerAgent } from "@/lib/server/agent-service";
import { routeError } from "@/lib/server/auth";
import { agentRegistrationSchema } from "@/lib/server/validation";

export async function POST(request: Request) {
  try {
    const input = agentRegistrationSchema.parse(await request.json());
    return NextResponse.json(await registerAgent(input), { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}
