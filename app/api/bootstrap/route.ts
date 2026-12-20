import { NextResponse } from "next/server";
import { getDashboardSnapshot } from "@/lib/server/dashboard";
import { routeError } from "@/lib/server/auth";

export async function GET() {
  try {
    return NextResponse.json(await getDashboardSnapshot());
  } catch (error) {
    return routeError(error);
  }
}
