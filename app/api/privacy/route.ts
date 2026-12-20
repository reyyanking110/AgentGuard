import { NextResponse } from "next/server";
import { updatePrivacy } from "@/lib/server/rules-service";
import { routeError } from "@/lib/server/auth";
import { privacySchema } from "@/lib/server/validation";

export async function PATCH(request: Request) {
  try {
    return NextResponse.json({ privacy: await updatePrivacy(privacySchema.parse(await request.json())) });
  } catch (error) {
    return routeError(error);
  }
}
