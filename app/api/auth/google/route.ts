import { NextResponse } from "next/server";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { HttpError, routeError } from "@/lib/server/auth";

export async function GET(request: Request) {
  try {
    if (!getPublicSupabaseConfig()) throw new HttpError(503, "SUPABASE_NOT_CONFIGURED", "Supabase Authentication is not configured.");
    const supabase = await createUserSupabaseClient();
    const origin = new URL(request.url).origin;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/auth/callback` },
    });
    if (error || !data.url) throw new HttpError(503, "GOOGLE_AUTH_NOT_CONFIGURED", "Google Authentication is not enabled for this Supabase project.");
    return NextResponse.redirect(data.url);
  } catch (error) {
    return routeError(error);
  }
}
