import { NextResponse } from "next/server";
import { z } from "zod";
import { setGlobalKillSwitch } from "@/lib/server/rules-service";
import { routeError } from "@/lib/server/auth";

export async function POST(request: Request) {
  try {
    const { enabled } = z.object({ enabled: z.boolean() }).parse(await request.json());
    return NextResponse.json(await setGlobalKillSwitch(enabled));
  } catch (error) {
    return routeError(error);
  }
}
