import { NextResponse } from "next/server";
import { z } from "zod";
import { updateAgent } from "@/lib/server/agent-service";
import { routeError } from "@/lib/server/auth";

const patchSchema = z.object({
  status: z.enum(["active", "paused", "revoked", "pending"]).optional(),
  permissions: z.array(z.enum(["read", "send", "delete", "purchase", "access", "*"])).max(5).optional(),
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(300).optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "No changes supplied." });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const patch = patchSchema.parse(await request.json());
    return NextResponse.json({ agent: await updateAgent(id, patch) });
  } catch (error) {
    return routeError(error);
  }
}
