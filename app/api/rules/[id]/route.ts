import { NextResponse } from "next/server";
import { z } from "zod";
import { updateRule } from "@/lib/server/rules-service";
import { routeError } from "@/lib/server/auth";

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  title: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  value: z.string().trim().max(100).optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "No changes supplied." });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return NextResponse.json({ rule: await updateRule(id, patchSchema.parse(await request.json())) });
  } catch (error) {
    return routeError(error);
  }
}
