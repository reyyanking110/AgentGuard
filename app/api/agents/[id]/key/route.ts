import { NextResponse } from "next/server";
import { rotateAgentKey } from "@/lib/server/agent-service";
import { routeError } from "@/lib/server/auth";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return NextResponse.json(await rotateAgentKey(id), { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}
