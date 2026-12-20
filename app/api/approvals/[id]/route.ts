import { NextResponse } from "next/server";
import { z } from "zod";
import { decideApproval } from "@/lib/server/approval-service";
import { routeError } from "@/lib/server/auth";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { decision } = z.object({ decision: z.enum(["approved", "rejected"]) }).parse(await request.json());
    return NextResponse.json({ approval: await decideApproval(id, decision) });
  } catch (error) {
    return routeError(error);
  }
}
