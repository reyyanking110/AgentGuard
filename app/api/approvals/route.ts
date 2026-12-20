import { NextResponse } from "next/server";
import { listApprovals } from "@/lib/server/approval-service";
import { routeError } from "@/lib/server/auth";

export async function GET() {
  try {
    return NextResponse.json({ approvals: await listApprovals() });
  } catch (error) {
    return routeError(error);
  }
}
