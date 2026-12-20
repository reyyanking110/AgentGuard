import { NextResponse } from "next/server";
import { authorizeUserGateway } from "@/lib/server/gateway";
import { routeError } from "@/lib/server/auth";
import { gatewayInputSchema } from "@/lib/server/validation";

export async function POST(request: Request) {
  try {
    const input = gatewayInputSchema.parse(await request.json());
    const { result } = await authorizeUserGateway(input);
    return NextResponse.json(result);
  } catch (error) {
    return routeError(error);
  }
}
