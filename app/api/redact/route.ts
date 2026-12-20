import { NextResponse } from "next/server";
import { z } from "zod";
import { redactSensitiveData } from "@/lib/guard";
import { ensureUserDefaults } from "@/lib/server/dashboard";
import { HttpError, requireUser, routeError } from "@/lib/server/auth";
import { mapPrivacy } from "@/lib/server/models";

const redactionSchema = z.object({ data: z.string().max(100_000) });

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const body = redactionSchema.parse(await request.json());
    await ensureUserDefaults(user.id);
    const { data: settings, error } = await supabase
      .from("agentguard_user_settings")
      .select("privacy")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new HttpError(500, "DATABASE_ERROR", "Privacy settings could not be loaded.");
    // Privacy is always loaded from the authenticated user's database record.
    // A browser-supplied privacy object must never weaken server-side masking.
    const result = redactSensitiveData(body.data, mapPrivacy(settings?.privacy));
    return NextResponse.json({ redacted: result.redacted, findings: result.findings });
  } catch (error) {
    return routeError(error);
  }
}
