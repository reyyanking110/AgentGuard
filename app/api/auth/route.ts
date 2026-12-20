import { NextResponse } from "next/server";
import { z } from "zod";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { HttpError, routeError, toSessionUser } from "@/lib/server/auth";

const credentialsSchema = z.object({
  action: z.enum(["sign-in", "sign-up", "sign-out"]),
  email: z.string().email().optional(),
  password: z.string().min(8).max(128).optional(),
  fullName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    if (!getPublicSupabaseConfig()) throw new HttpError(503, "SUPABASE_NOT_CONFIGURED", "Supabase Authentication is not configured.");
    const body = credentialsSchema.parse(await request.json());
    const supabase = await createUserSupabaseClient();

    if (body.action === "sign-out") {
      const { error } = await supabase.auth.signOut();
      if (error) throw new HttpError(400, "SIGNOUT_FAILED", "Could not sign out.");
      return NextResponse.json({ ok: true });
    }
    if (!body.email || !body.password) throw new HttpError(400, "INVALID_CREDENTIALS", "Email and password are required.");

    if (body.action === "sign-up") {
      const origin = new URL(request.url).origin;
      const { data, error } = await supabase.auth.signUp({
        email: body.email,
        password: body.password,
        options: {
          data: { full_name: body.fullName || "" },
          emailRedirectTo: `${origin}/auth/callback`,
        },
      });
      if (error) throw new HttpError(400, "SIGNUP_FAILED", error.message);
      return NextResponse.json({
        user: data.user ? toSessionUser(data.user) : null,
        needsConfirmation: !data.session,
      });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email: body.email, password: body.password });
    if (error || !data.user) throw new HttpError(401, "AUTH_FAILED", "Invalid email or password.");
    return NextResponse.json({ user: toSessionUser(data.user), needsConfirmation: false });
  } catch (error) {
    return routeError(error);
  }
}
