import { NextResponse } from "next/server";
import { createRule } from "@/lib/server/rules-service";
import { routeError } from "@/lib/server/auth";
import { ruleInputSchema } from "@/lib/server/validation";

export async function POST(request: Request) {
  try {
    return NextResponse.json({ rule: await createRule(ruleInputSchema.parse(await request.json())) }, { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}
